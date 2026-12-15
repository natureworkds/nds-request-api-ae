import { mkdtemp, mkdir, writeFile, readFile, readdir, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { validateRootConfig } from '../../../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../../../ae/src/cli/sources/source-normalize.js';
import { prepareGeneratedTree } from '../../../../ae/src/cli/generation/generator.js';
import { verifyGeneratedTree } from '../../../../ae/src/cli/generation/generation-integrity.js';
import { runClientTypeWorker } from '../../../../ae/src/cli/analysis/client/client-type-analysis.js';
const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const schemaRef = name => ({ $ref: '#/components/schemas/' + name });
const response = schema => ({ description: 'typed fixture', content: { 'application/json': { schema } } });
const model = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false
});
export function clientTypeSpecs() {
  const before = {
    openapi: '3.1.0',
    info: { title: 'Actual generated type surfaces', version: '1' },
    security: [],
    paths: {},
    components: { schemas: {} }
  };
  const schemas = before.components.schemas;
  Object.assign(schemas, {
    Input: model({ name: { type: 'string' }, note: { type: 'string' } }, ['name']),
    Wide: model({ state: { type: 'string', enum: ['A'] } }),
    Narrow: model({ state: { type: 'string', enum: ['A', 'B'] } }),
    Optional: model({ id: { type: 'string' }, note: { type: 'string' } }, ['id']),
    Nested: model({ profile: model({ id: { type: 'string' }, note: { type: 'string' } }, ['id']) }),
    Problem: model({ message: { type: 'string' }, detail: { type: 'string' } }, ['message']),
    Tree: model({ value: { type: 'string', enum: ['A'] }, children: { type: 'array', items: schemaRef('Tree') } }, [
      'value'
    ]),
    Unused: model({ value: { type: 'string' } }),
    Removed: model({ id: { type: 'string' } })
  });
  const add = (route, name, type = 'Wide') => {
    const operation = { operationId: name, responses: { 200: response(schemaRef(type)) } };
    before.paths[route] = { get: operation };
    return operation;
  };
  add('/required', 'getRequired').parameters = [{ in: 'query', name: 'query', schema: { type: 'string' } }];
  add('/literal', 'getLiteral').parameters = [
    { in: 'query', name: 'old', schema: { type: 'string' } },
    { in: 'query', name: 'kept', schema: { type: 'string' } }
  ];
  add('/wider-input', 'getWiderInput').parameters = [
    { in: 'query', name: 'mode', required: true, schema: { type: 'string', enum: ['A'] } }
  ];
  before.paths['/body'] = {
    post: {
      operationId: 'postBody',
      requestBody: { required: true, content: { 'application/json': { schema: schemaRef('Input') } } },
      responses: { 200: response(schemaRef('Wide')) }
    }
  };
  add('/wide', 'getWide');
  add('/narrow', 'getNarrow', 'Narrow');
  add('/optional', 'getOptional', 'Optional');
  add('/nested', 'getNested', 'Nested');
  add('/recursive', 'getRecursive', 'Tree');
  add('/errors', 'getErrors').responses[400] = response(schemaRef('Problem'));
  add('/guard', 'getGuard').responses[404] = response(schemaRef('Problem'));
  add('/status', 'getStatus');
  const correlation = add('/correlation', 'getCorrelation');
  correlation.responses = {
    200: response(model({ kind: { type: 'string', enum: ['A'] } })),
    201: response(model({ kind: { type: 'string', enum: ['B'] } }))
  };
  add('/blob', 'getBlob');
  add('/alias', 'getAlias');
  add('/unchanged', 'getUnchanged');
  const after = structuredClone(before),
    changed = after.components.schemas;
  after.paths['/required'].get.parameters[0].required = true;
  after.paths['/literal'].get.parameters.shift();
  after.paths['/wider-input'].get.parameters[0].schema.enum.push('B');
  changed.Input.required.push('note');
  changed.Wide.properties.state.enum.push('B');
  changed.Narrow.properties.state.enum = ['A'];
  delete changed.Optional.properties.note;
  delete changed.Nested.properties.profile.properties.note;
  delete changed.Problem.properties.detail;
  delete after.paths['/guard'].get.responses[404];
  after.paths['/errors'].get.responses[403] = response(schemaRef('Problem'));
  after.paths['/status'].get.responses[201] = response({ type: 'string' });
  [after.paths['/correlation'].get.responses[200], after.paths['/correlation'].get.responses[201]] = [
    after.paths['/correlation'].get.responses[201],
    after.paths['/correlation'].get.responses[200]
  ];
  changed.Tree.properties.value.enum.push('B');
  changed.Unused.required = [];
  delete changed.Removed;
  changed.Added = model({ id: { type: 'string' } });
  return { before, after };
}
export async function createClientTypeFixture() {
  const root = await mkdtemp(path.join(tmpdir(), 'nds client types '));
  try {
    await mkdir(path.join(root, 'node_modules'));
    await symlink(
      path.join(repository, 'ae'),
      path.join(root, 'node_modules/quasar-app-extension-nds-request-api'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
    const source = validateRootConfig(
      {
        version: 1,
        sources: [
          {
            id: 'typed',
            origin: 'backend',
            output: 'src/api/typed',
            grouping: { by: 'single' },
            spec: { type: 'file', path: 'spec.json' }
          }
        ]
      },
      root
    ).sources[0];
    const specs = clientTypeSpecs();
    const build = async (spec, target, configuration = source) => {
      await writeFile(path.join(root, 'spec.json'), JSON.stringify(spec));
      const loaded = await loadSource(root, configuration),
        generated = await prepareGeneratedTree([{ source: configuration, canonical: loaded.canonical }], target);
      verifyGeneratedTree(target, generated);
      const contents = {};
      const walk = async directory => {
        for (const entry of await readdir(path.join(target, directory), { withFileTypes: true })) {
          const file = directory + '/' + entry.name;
          if (entry.isDirectory()) await walk(file);
          else if (file.endsWith('.ts')) contents[file] = await readFile(path.join(target, file), 'utf8');
        }
      };
      await walk('src/api');
      return contents;
    };
    const before = await build(specs.before, root),
      after = await build(specs.after, path.join(root, '.nds-api', 'new'));
    const input = {
      root,
      before,
      after,
      sources: [
        {
          id: source.id,
          before: { output: source.output, origin: source.origin },
          after: { output: source.output, origin: source.origin }
        }
      ]
    };
    const result = await runClientTypeWorker(input);
    return { root, input, result, source, specs, build, dispose: () => rm(root, { recursive: true, force: true }) };
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}
