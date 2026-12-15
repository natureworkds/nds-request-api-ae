import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, copyFile, symlink, realpath, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { verifyEnumExtensionBrowser } from './verification/browser/enum-extensions-browser-v3.mjs';
import {
  enumExtensionCases,
  enumExtensionSpec,
  enumExtensionUsage,
  enumExtensionBrowserEntry
} from '../tests/fixtures/cli/comparison/enum-extensions-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const { values } = parseArgs({
  options: { host: { type: 'string' }, output: { type: 'string' }, sha256: { type: 'string' } }
});
assert.ok(values.host && values.output, 'Pass --host for an installed sample host and a new --output in AE/.workbuddy');
const installedHost = await realpath(values.host),
  base = path.resolve(values.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(base);
const archive = await auditClientTarball(path.join(installedHost, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js',
  'src/cli/comparison-view.js'
]);
assert.equal(archive.sha256, values.sha256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const installed = await realpath(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), sha);
const req = createRequire(path.join(installedHost, 'package.json'));
const ts = req('typescript');
const { env, removedSitesConfigCount } = localGitEnvironment();
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  candidate: archive.sha256,
  node: process.version,
  typescript: ts.version,
  auditedModules: Object.keys(archive.hashes).length,
  removedSitesConfigCount,
  commands: [],
  cases: [],
  completed: false
};
let sequence = 0;
async function command(label, file, args, cwd, expected = 0) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 16 * 1024 * 1024
  });
  const log = path.join(base, String(++sequence).padStart(2, '0') + '-' + label + '.log');
  await writeFile(log, String(result.stdout ?? '') + String(result.stderr ?? ''), { flag: 'wx' });
  record.commands.push({
    label,
    args,
    code: result.status,
    expected,
    log: path.relative(root, log),
    ...(result.error ? { error: result.error.message } : {})
  });
  await writeFile(path.join(base, 'commands.json'), JSON.stringify(record.commands, null, 2) + '\n');
  assert.ok(!result.error, result.error?.message);
  assert.equal(result.status, expected, label);
  return String(result.stdout ?? '') + String(result.stderr ?? '');
}
const cli = (label, host, args, expected = 0) =>
  command(label, path.join(installed, 'src/cli/bin.js'), args, host, expected);
async function tree(dir, prefix = '') {
  const out = {};
  for (const entry of await readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const file = path.join(prefix, entry.name);
    if (entry.isDirectory()) Object.assign(out, await tree(dir, file));
    else out[file] = hash(await readFile(path.join(dir, file)));
  }
  return out;
}
function constantMembers(text, name) {
  const sf = ts.createSourceFile('model.ts', text, ts.ScriptTarget.Latest, true);
  let members;
  const visit = node => {
    if (ts.isVariableDeclaration(node) && node.name.getText(sf) === name) {
      const value = node.initializer;
      assert.ok(value && ts.isAsExpression(value) && ts.isObjectLiteralExpression(value.expression));
      members = value.expression.properties.map(p => p.name.getText(sf).replace(/^['"]|['"]$/gu, ''));
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  assert.ok(members, name);
  return members;
}
const cases = enumExtensionCases();
try {
  await symlink(
    path.join(installedHost, 'node_modules'),
    path.join(base, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  await writeFile(path.join(base, 'package.json'), '{"type":"module","private":true}');
  for (const item of cases) {
    const host = path.join(base, item.id);
    await mkdir(host);
    await symlink(
      path.join(installedHost, 'node_modules'),
      path.join(host, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    await copyFile(path.join(installedHost, '.gitattributes'), path.join(host, '.gitattributes'));
    await writeFile(path.join(host, 'package.json'), '{"type":"module","private":true}');
    await writeFile(
      path.join(host, 'nds-api.config.json'),
      JSON.stringify({
        version: 1,
        sources: [
          {
            id: 'enums',
            origin: 'backend',
            output: 'src/api/enums',
            grouping: { by: 'single' },
            spec: { type: 'file', path: 'spec.json' }
          }
        ]
      })
    );
    await writeFile(path.join(host, 'spec.json'), JSON.stringify(enumExtensionSpec(item), null, 2) + '\n');
    await cli(item.id + '-pull', host, ['pull']);
    await cli(item.id + '-apply', host, ['apply']);
    const positive = enumExtensionUsage(item);
    await writeFile(path.join(host, 'usage.ts'), positive);
    await writeFile(path.join(host, 'negative.ts'), positive.replaceAll('@ts-expect-error', 'removed-expect-error'));
    const compilerOptions = {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'Bundler',
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      types: [],
      lib: ['ES2022', 'DOM', 'DOM.Iterable']
    };
    await writeFile(path.join(host, 'tsconfig.json'), JSON.stringify({ compilerOptions, include: ['usage.ts'] }));
    await writeFile(
      path.join(host, 'negative-tsconfig.json'),
      JSON.stringify({ compilerOptions, include: ['negative.ts'] })
    );
    await command(item.id + '-positive', req.resolve('typescript/bin/tsc'), ['-p', 'tsconfig.json'], host);
    const negative = await command(
      item.id + '-negative',
      req.resolve('typescript/bin/tsc'),
      ['-p', 'negative-tsconfig.json'],
      host,
      2
    );
    const diagnostics = [...negative.matchAll(/negative\.ts\((\d+),\d+\): error TS(\d+)/gu)].map(m => ({
      line: Number(m[1]),
      code: Number(m[2])
    }));
    const expectedLines = positive.split('\n').flatMap((line, i) => (line.includes('@ts-expect-error') ? [i + 2] : []));
    assert.deepEqual(
      diagnostics.map(d => d.line),
      expectedLines
    );
    const text = await readFile(path.join(host, 'src/api/enums/enums.ts'), 'utf8');
    const canonical = JSON.parse(await readFile(path.join(host, '.nds-api/baseline/enums/openapi.json')));
    const properties = canonical.components.schemas.Payload.properties;
    for (const key of ['x-enumNames', 'x-enum-varnames']) {
      const original = (
        item.version === '2.0' ? enumExtensionSpec(item).definitions : enumExtensionSpec(item).components.schemas
      ).Payload.properties.state[key];
      if (original) assert.deepEqual(properties.state[key], original);
    }
    record.cases.push({
      ...item,
      stateMembers: constantMembers(text, 'PayloadState'),
      modeMembers: constantMembers(text, 'PayloadMode'),
      canonicalState: properties.state,
      canonicalNote: properties.note,
      positiveErrors: 0,
      negativeDiagnostics: diagnostics,
      generated: await tree(path.join(host, 'src/api')),
      canonicalSha256: hash(await readFile(path.join(host, '.nds-api/baseline/enums/openapi.json')))
    });
    console.log(item.id, record.cases.at(-1).stateMembers.join(','), '0 positive /', diagnostics.length, 'negative');
  }
  await writeFile(path.join(base, 'probe.ts'), enumExtensionBrowserEntry(cases));
  const viteReq = createRequire(await realpath(path.join(installedHost, 'node_modules/@quasar/app-vite/package.json')));
  const { build } = await import(pathToFileURL(viteReq.resolve('vite')).href);
  await build({
    root: base,
    configFile: false,
    logLevel: 'warn',
    build: {
      target: 'es2022',
      lib: { entry: path.join(base, 'probe.ts'), formats: ['es'], fileName: () => 'probe.js' },
      rollupOptions: { output: { inlineDynamicImports: true } }
    }
  });
  const bundle = await readFile(path.join(base, 'dist/probe.js'));
  record.bundleSha256 = hash(bundle);
  record.browser = await verifyEnumExtensionBrowser(base, bundle, cases);
  const host = path.join(base, 'oas3-names');
  const baseline = await tree(path.join(host, '.nds-api/baseline'));
  const generated = await tree(path.join(host, 'src/api'));
  await writeFile(
    path.join(host, 'old-host.ts'),
    "import {PayloadState,PayloadMode} from './src/api/enums/enums';\nexport const oldValues=[PayloadState.Disabled,PayloadMode.Stopped];\n"
  );
  const config = JSON.parse(await readFile(path.join(host, 'tsconfig.json')));
  config.include.push('old-host.ts');
  await writeFile(path.join(host, 'tsconfig.json'), JSON.stringify(config));
  await command('old-host-before', req.resolve('typescript/bin/tsc'), ['-p', 'tsconfig.json'], host);
  await cli('adopted-generate-preview', host, ['generate', '--preview']);
  assert.deepEqual(await tree(path.join(host, '.nds-api/baseline')), baseline);
  assert.deepEqual(await tree(path.join(host, 'src/api')), generated);
  await writeFile(
    path.join(host, 'spec.json'),
    JSON.stringify(enumExtensionSpec(cases.find(c => c.id === 'oas3-renamed')), null, 2) + '\n'
  );
  await cli('rename-pull', host, ['pull']);
  await cli('rename-diff-code', host, ['diff', '--code', '--format', 'json', '--out', 'rename-report.json']);
  const rejectedGenerate = await cli('rename-generate-preview', host, ['generate', '--preview'], 1);
  assert.equal(JSON.parse(rejectedGenerate.trim()).code, 'CLI_SOURCE_STATE_INVALID');
  assert.deepEqual(await tree(path.join(host, '.nds-api/baseline')), baseline);
  assert.deepEqual(await tree(path.join(host, 'src/api')), generated);
  await cli('rename-apply', host, ['apply']);
  const consumerFailure = await command(
    'old-host-after',
    req.resolve('typescript/bin/tsc'),
    ['-p', 'tsconfig.json'],
    host,
    2
  );
  assert.equal((consumerFailure.match(/error TS2339/gu) ?? []).length, 2);
  record.rename = {
    adoptedGenerateExitCode: 0,
    reviewingGenerateExitCode: 1,
    reviewingGenerateDiagnostic: 'CLI_SOURCE_STATE_INVALID',
    baselineReadOnlyBeforeApply: true,
    generatedReadOnlyBeforeApply: true,
    oldHostBeforeErrors: 0,
    oldHostAfterMissingMemberErrors: 2,
    report: JSON.parse(await readFile(path.join(host, 'rename-report.json'))),
    generatedAfter: await tree(path.join(host, 'src/api'))
  };
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log('E3 enum extension observations completed', base);
