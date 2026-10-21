// @ts-nocheck
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { renderClient } from './codegen.js';
import { collectOperations, reportDiff } from './openapi-model.js';
import { resolveExternalRefs } from './openapi-refs.js';

const configName = 'nds-api.config.json';
const swagger2openapi = createRequire(import.meta.url)('swagger2openapi');

function fail(message) {
  throw new Error(message);
}

function safeId(value) {
  const result = String(value ?? '').replace(/[^\w$]/g, '_');
  return /^[A-Za-z_$]/.test(result) ? result : `_${result}`;
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function getSource(config) {
  const source = config.source;
  if (!source?.id || !source?.kind || !['file', 'url'].includes(source.kind) || !source.location)
    fail('source requires id, kind (file|url), and location.');
  return source;
}

async function loadSpec(config, root) {
  const source = getSource(config);
  const headers = {};
  for (const [name, envName] of Object.entries(source.headersEnv ?? {})) {
    if (!process.env[envName]) fail(`Missing environment variable ${envName} for source header ${name}.`);
    headers[name] = process.env[envName];
  }
  let content;
  if (source.kind === 'file') content = await readFile(path.resolve(root, source.location));
  else {
    const response = await fetch(source.location, {
      headers,
      signal: AbortSignal.timeout(config.pullTimeoutMs ?? 30000)
    });
    if (!response.ok) fail(`OpenAPI source returned HTTP ${response.status} ${response.statusText}.`);
    if (new URL(response.url).origin !== new URL(source.location).origin)
      fail('OpenAPI source redirected to a different origin; credentials were not forwarded.');
    content = Buffer.from(await response.arrayBuffer());
  }
  if (content.byteLength > 10 * 1024 * 1024) fail('OpenAPI source exceeds 10 MiB.');
  let spec;
  try {
    spec = parse(content.toString('utf8'));
  } catch (error) {
    fail(`Cannot parse OpenAPI document ${source.location}: ${error.message}`);
  }
  const dependencyHashes = await resolveExternalRefs(spec, source, root, headers, config.pullTimeoutMs ?? 30000);
  const inputVersion = spec.swagger === '2.0' ? 'Swagger 2.0' : spec.openapi;
  if (spec.swagger === '2.0') {
    try {
      const converted = await new Promise((resolve, reject) =>
        swagger2openapi.convertObj(spec, {}, (error, result) => (error ? reject(error) : resolve(result.openapi)))
      );
      spec = converted;
    } catch (error) {
      fail(`Cannot convert Swagger 2.0 document: ${error.message}`);
    }
  }
  const ops = collectOperations(spec);
  return { source, spec, ops, content, dependencyHashes, inputVersion };
}

async function readConfig(root) {
  const file = path.join(root, configName);
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') fail(`Missing ${configName} in ${root}.`);
    throw error;
  }
}

function snapshotDir(root, sourceId) {
  return path.join(root, '.nds-api', 'snapshots', safeId(sourceId));
}

async function currentSnapshot(root, sourceId) {
  const dir = snapshotDir(root, sourceId);
  try {
    const ref = JSON.parse(await readFile(path.join(dir, 'latest.json'), 'utf8'));
    return JSON.parse(await readFile(path.join(dir, `${ref.snapshotId ?? ref.sha256}.json`), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function runOpenApiCli(argv = process.argv.slice(2)) {
  const root = process.cwd();
  const command = argv[0] ?? 'help';
  if (command === 'help' || command === '--help' || command === '-h') {
    console.log(
      'Usage: nds-api <pull|diff|generate>\n  pull       fetch/validate and save an immutable OpenAPI snapshot\n  diff       compare the latest snapshot with its predecessor\n  generate   generate typed grouped functions from the latest snapshot'
    );
    return;
  }
  const config = await readConfig(root);
  const source = getSource(config);
  if (command === 'pull') {
    const { spec, ops, content, dependencyHashes, inputVersion } = await loadSpec(config, root);
    const hash = createHash('sha256').update(content);
    for (const dependencyHash of dependencyHashes) hash.update(`\0${dependencyHash}`);
    const sha256 = hash.digest('hex');
    const snapshotId = `${sha256}-v3`;
    const previous = await currentSnapshot(root, source.id);
    const snapshot = {
      sourceId: source.id,
      sha256,
      sourceSha256: createHash('sha256').update(content).digest('hex'),
      externalReferenceCount: dependencyHashes.length,
      snapshotId,
      fetchedAt: new Date().toISOString(),
      openapi: spec.openapi,
      inputVersion,
      title: spec.info?.title ?? source.id,
      operationCount: ops.length,
      operations: ops.map(({ route, method, id, operation, pathItem, security }) => ({
        operationId: id,
        path: route,
        method,
        tags: operation.tags ?? [],
        summary: operation.summary ?? '',
        pathItemParameters: plain(pathItem.parameters ?? []),
        parameters: plain(operation.parameters ?? []),
        requestBody: plain(operation.requestBody ?? null),
        responses: plain(operation.responses ?? {}),
        security: plain(security)
      })),
      spec
    };
    const dir = snapshotDir(root, source.id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${snapshotId}.json`), `${JSON.stringify(snapshot, null, 2)}\n`, {
      flag: 'wx'
    }).catch(error => {
      if (error.code !== 'EEXIST') throw error;
    });
    const prior = previous?.snapshotId ?? previous?.sha256;
    await writeFile(
      path.join(dir, 'latest.json'),
      `${JSON.stringify({ sha256, snapshotId, previous: prior ?? null }, null, 2)}\n`
    );
    console.log(
      `已校验并保存 ${snapshot.title}: ${inputVersion === 'Swagger 2.0' ? 'Swagger 2.0 → ' : ''}OpenAPI ${snapshot.openapi}, ${ops.length} operations, ${dependencyHashes.length} external refs, SHA256 ${sha256}`
    );
    if (ops.some(item => !item.security.declared))
      console.log(
        '提示：部分 operation 未声明 OpenAPI security；这不代表接口公开，宿主仍可按 origin 配置认证 provider。'
      );
    if (previous) console.log(reportDiff(previous, snapshot));
    else console.log('这是首个快照；尚无基线可比较。');
    return;
  }
  const latest = await currentSnapshot(root, source.id);
  if (!latest) fail('No snapshot found. Run `nds-api pull` first.');
  if (command === 'diff') {
    const ref = JSON.parse(await readFile(path.join(snapshotDir(root, source.id), 'latest.json'), 'utf8'));
    if (!ref.previous) console.log('这是首个快照；尚无基线可比较。');
    else {
      const previous = JSON.parse(
        await readFile(path.join(snapshotDir(root, source.id), `${ref.previous}.json`), 'utf8')
      );
      console.log(reportDiff(previous, latest));
    }
    return;
  }
  if (command === 'generate') {
    const dest = path.resolve(root, config.output ?? 'src/api/generated');
    if (!dest.startsWith(root + path.sep)) fail('output must stay inside the project directory.');
    await mkdir(dest, { recursive: true });
    const selected = latest.operations.filter(op => {
      const byTag =
        !Array.isArray(config.includeTags) ||
        config.includeTags.length === 0 ||
        op.tags.some(tag => config.includeTags.includes(tag));
      const byId =
        !Array.isArray(config.includeOperationIds) ||
        config.includeOperationIds.length === 0 ||
        config.includeOperationIds.includes(op.operationId);
      return byTag && byId;
    });
    if (!selected.length) fail('includeTags did not match any operations.');
    const sourceText = renderClient(
      source.id,
      selected.map(op => ({
        id: op.operationId,
        route: op.path,
        method: op.method,
        operation: { ...op, operationId: op.operationId },
        pathItem: { parameters: op.pathItemParameters }
      })),
      latest.spec
    );
    await writeFile(path.join(dest, 'api.ts'), sourceText);
    console.log(`已生成 ${selected.length}/${latest.operationCount} 个 typed operations: ${path.join(dest, 'api.ts')}`);
    return;
  }
  fail(`Unknown command: ${command}. Use pull, diff, generate, or help.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runOpenApiCli().catch(error => {
    console.error(`nds-api: ${error.message}`);
    process.exitCode = 1;
  });
}
