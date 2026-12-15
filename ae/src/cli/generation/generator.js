import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { generate } from 'orval';
import { generateVerbImports, getBody, withReporter, noopReporter } from '@orval/core';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { operations, isSelectedOperation, resolvedObject } from '../model/api-model.js';
import { resolveNames } from '../model/api-names.js';
import { localReferenceView } from '../sources/source-references.js';
import { operationMetadata } from './generator-metadata.js';
import { parameterExpression } from './generator-parameters.js';
import { prepareInputView } from './generator-input-view.js';
import { streamOperation } from './generator-streams.js';
import { operationProjections } from './generator-projection.js';
import { responseTypes } from './generator-responses.js';
import { prepareOrvalReferences } from './generator-references.js';
import { relativeImport, writeSharedEntries } from './generator-shared.js';
import { generatedHeader as header } from '../model/generated-layout.js';
const sdk = 'quasar-app-extension-nds-request-api';
/** @param {string} identity */
const internalName = identity => 'op' + createHash('sha256').update(identity).digest('hex').slice(0, 16);

/** Internal B-stage generator. Only prepares a staged tree; never commits formal outputs or a baseline.
 * @param {{source:import('../sources/source-config.js').SourceConfig,canonical:Record<string,unknown>,locations?:Record<string,import('../reports/report-types.js').Location>,adoptedNames?:Record<string,import('../model/api-names.js').OperationName>}[]} inputs
 * @param {string} stageRoot
 */
export async function prepareGeneratedTree(inputs, stageRoot) {
  /** @type {{source:import('../sources/source-config.js').SourceConfig,projectionDiagnostics:ReturnType<typeof operationProjections>['diagnostics'],sourceKey:string,names:ReturnType<typeof resolveNames>['effective'],exports:Record<string,{flat:string,builder:string}>}[]} */
  const generated = [];
  const sourceKeys = new Set();
  await mkdir(path.join(stageRoot, 'src/api'), { recursive: true });
  const templates = await Promise.all(
    ['bind', 'invocation', 'stream', 'serialize', 'parameters', 'body', 'projection'].map(name =>
      readFile(new URL(`./templates/${name}.template.ts.txt`, import.meta.url), 'utf8')
    )
  );
  await writeFile(path.join(stageRoot, 'src/api/bind.ts'), templates.join('\n'));
  for (const input of inputs) {
    const { source } = input;
    const view = await localReferenceView(input.canonical, source.id);
    const projections = new Map(
      operations(view, source.id)
        .filter(item => isSelectedOperation(item, source))
        .map(item => [item.identity, operationProjections(view, item, source, input.locations)])
    );
    await prepareOrvalReferences(view, source.id);
    // Only recognized OpenAPI declarations are masked, never DTO properties called servers.
    delete view.servers;
    const items = operations(view, source.id);
    for (const item of items) {
      delete item.pathItem.servers;
      delete item.operation.servers;
    }
    const naming = resolveNames(items, source, input.adoptedNames);
    if (sourceKeys.has(naming.sourceKey))
      fail('GENERATION_NAME_CONFLICT', '多个 source 规范化后使用了同一导出键。', { sourceId: source.id });
    sourceKeys.add(naming.sourceKey);
    const selected = items.filter(item => isSelectedOperation(item, source));
    const idempotency = prepareInputView(view, selected, source.id);
    const streams = new Set(selected.filter(item => streamOperation(view, item, source)).map(item => item.identity));
    const selectedIds = new Set(selected.map(item => item.identity));
    // This is an isolated generation view; the canonical contract remains complete.
    if (isRecord(view.paths))
      for (const item of items)
        if (!selectedIds.has(item.identity))
          delete (/** @type {Record<string,unknown>} */ (view.paths[item.route])[item.method.toLowerCase()]);
    const target = path.posix.join(source.output, source.id + '.ts');
    const directory = path.join(stageRoot, source.output);
    if (!path.resolve(directory).startsWith(path.resolve(stageRoot) + path.sep))
      fail('GENERATION_OUTPUT_INVALID', '暂存输出超出准备目录。', { sourceId: source.id });
    await mkdir(directory, { recursive: true });
    const byIdentity = new Map(selected.map(item => [item.identity, item]));
    /** @type {Map<string,{flat:string,builder:string}>} */
    const symbols = new Map();
    try {
      await withReporter(noopReporter, () =>
        generate(
          {
            input: { target: view, parserOptions: { externalRefs: { allow: [] } } },
            output: {
              target: path.join(stageRoot, target),
              mode: 'single',
              headers: true,
              urlEncodeParameters: false,
              override: {
                header: false,
                useDates: false
              },
              client: () => ({
                dependencies: () => [
                  {
                    dependency: './mutator',
                    exports: [
                      { name: 'bindOperation', values: true },
                      { name: 'bindStreamOperation', values: true },
                      { name: 'prepareRequest', values: true },
                      { name: 'ProjectionData' }
                    ]
                  },
                  { dependency: sdk, exports: [{ name: 'NdsAPI' }, { name: 'HttpResult' }] }
                ],
                header: () => header,
                client: (verb, options) => {
                  const identity = `${verb.verb.toUpperCase()} ${verb.pathRoute}`;
                  const item = byIdentity.get(identity);
                  if (!item)
                    fail('GENERATION_OPERATION_MISMATCH', 'Orval 生成了选择范围之外的 operation。', {
                      sourceId: source.id
                    });
                  const name = naming.effective[identity];
                  if (!name) fail('GENERATION_OPERATION_MISMATCH', '缺少有效导出名字。', { sourceId: source.id });
                  const metadata = operationMetadata(
                    view,
                    item,
                    source,
                    input.canonical,
                    input.locations,
                    projections.get(identity)?.plans
                  );
                  let selectedBody = verb.body;
                  if (metadata.body) {
                    const raw = resolvedObject(view, item.operation.requestBody, source.id);
                    const content = isRecord(raw.content) ? raw.content : {};
                    selectedBody = getBody({
                      requestBody: /** @type {Parameters<typeof getBody>[0]['requestBody']} */ ({
                        ...raw,
                        content: { [metadata.body.mediaType]: content[metadata.body.mediaType] }
                      }),
                      operationName: verb.operationName,
                      context: options.context
                    });
                  }
                  const types = responseTypes(verb, metadata, item.method);
                  if (!types.success)
                    fail('GENERATION_RESPONSE_UNSUPPORTED', '此接口没有可用的成功响应类型。', { sourceId: source.id });
                  let bodyIndex = verb.props.findIndex(prop => prop.type === 'body');
                  const props = verb.props.map(prop =>
                    metadata.body && prop.type === 'body'
                      ? `${prop.name}${prop.required ? '' : '?'}:${metadata.body.kind === 'binary' ? 'Blob' : metadata.body.kind === 'text' ? 'string' : selectedBody.definition || 'unknown'}`
                      : prop.definition
                  );
                  if (metadata.body && bodyIndex === -1) {
                    bodyIndex = props.length;
                    props.push(
                      `body${metadata.body.required ? '' : '?'}:${metadata.body.kind === 'binary' ? 'Blob' : metadata.body.kind === 'text' ? 'string' : 'unknown'}`
                    );
                  }
                  const body = metadata.body
                    ? `{...${JSON.stringify(metadata.body)},value:args[${bodyIndex}]}`
                    : 'undefined';
                  const { body: _body, ...runtimeMetadata } = metadata;
                  const descriptor = {
                    meta: {
                      sourceId: source.id,
                      ...name,
                      operationId: String(
                        item.operation.operationId ?? naming.suggestions[identity]?.operation ?? name.operation
                      ),
                      method: item.method,
                      path: item.route,
                      summary:
                        typeof item.operation.summary === 'string'
                          ? item.operation.summary
                              .replace(/<[^>]*>/gu, '')
                              .replace(/\s+/gu, ' ')
                              .trim()
                          : ''
                    },
                    origin: source.origin,
                    method: item.method,
                    path: item.route,
                    arity: props.length,
                    statuses: types.statuses,
                    errorStatuses: types.errorStatuses,
                    ...(idempotency.has(identity) ? { idempotency: idempotency.get(identity) } : {}),
                    ...runtimeMetadata
                  };
                  const builder = 'create' + internalName(identity);
                  if (symbols.has(identity) || [...symbols.values()].some(symbol => symbol.flat === verb.operationName))
                    fail('GENERATION_NAME_CONFLICT', 'Orval 实际导出存在重复，不能猜测绑定。', { sourceId: source.id });
                  symbols.set(identity, { flat: verb.operationName, builder });
                  const bind = streams.has(identity) ? 'bindStreamOperation' : 'bindOperation';
                  const generics = streams.has(identity)
                    ? `[${props.join(',')}]`
                    : `[${props.join(',')}],${types.success},${types.errors}`;
                  const implementation = `export const ${builder}=(instance?:NdsAPI)=>${bind}<${generics}>(${JSON.stringify(descriptor)},instance,(args)=>prepareRequest(${JSON.stringify(item.route)},${parameterExpression(view, item, verb, source.id)},${body}));\nexport const ${verb.operationName}=/*#__PURE__*/${builder}();\n`;
                  return { implementation, imports: generateVerbImports({ ...verb, body: selectedBody }) };
                }
              })
            }
          },
          stageRoot,
          { logLevel: 'error', throwOnError: true, failOnWarnings: true }
        )
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'CliError') throw error;
      fail('GENERATION_FAILED', '固定 Orval/AE 组合未能生成完整产物；正式文件和基线未写入。', {
        sourceId: source.id,
        stage: 'generation'
      });
    }
    const shared = relativeImport(path.posix.join(source.output, 'mutator.ts'), 'src/api/bind.ts');
    if (symbols.size !== selected.length)
      fail('GENERATION_OPERATION_MISMATCH', 'Orval 实际产物未覆盖所有选中接口。', { sourceId: source.id });
    await writeFile(
      path.join(directory, 'mutator.ts'),
      `${header}export {bindOperation,bindStreamOperation,prepareRequest} from ${JSON.stringify(shared)};\nexport type {ProjectionData} from ${JSON.stringify(shared)};\nexport const sourceId=${JSON.stringify(source.id)};\nexport const origin=${JSON.stringify(source.origin)};\n`
    );
    const groups = [...new Set(selected.map(item => naming.effective[item.identity]?.group))].filter(
      group => group !== undefined
    );
    const build = (factory = false) =>
      `frozenRecord({${groups
        .map(
          group =>
            `${JSON.stringify(group)}:frozenRecord({${selected
              .filter(item => naming.effective[item.identity]?.group === group)
              .map(
                item =>
                  `${JSON.stringify(naming.effective[item.identity]?.operation)}:operations.${factory ? symbols.get(item.identity)?.builder : symbols.get(item.identity)?.flat}${factory ? '(instance)' : ''}`
              )
              .join(',')}})`
        )
        .join(',')},$meta:meta})`;
    const barrel = `${header}import * as operations from './${source.id}';\nimport {createHttp} from '${sdk}';\nimport type {NdsAPI} from '${sdk}';\nimport {frozenRecord} from ${JSON.stringify(relativeImport(path.posix.join(source.output, 'index.ts'), 'src/api/bind.ts'))};\nconst meta=frozenRecord({sourceId:${JSON.stringify(source.id)},origin:${JSON.stringify(source.origin)},groups:Object.freeze(${JSON.stringify(groups)})});\nconst generatedSource=${build()};\nexport {generatedSource as ${naming.sourceKey}};\nexport function createSourceApi(instance:NdsAPI){createHttp(instance);return ${build(true)};}\nexport type * from './${source.id}';\n`;
    await writeFile(path.join(directory, 'index.ts'), barrel);
    generated.push({
      source,
      projectionDiagnostics: [...projections.values()].flatMap(value => value.diagnostics),
      sourceKey: naming.sourceKey,
      names: Object.fromEntries(
        selected.map(item => {
          const name = naming.effective[item.identity];
          if (!name) fail('GENERATION_OPERATION_MISMATCH', '缺少已验证的有效导出名字。', { sourceId: source.id });
          return [item.identity, name];
        })
      ),
      exports: Object.fromEntries(symbols)
    });
  }
  await writeSharedEntries(generated, stageRoot);
  return generated;
}
