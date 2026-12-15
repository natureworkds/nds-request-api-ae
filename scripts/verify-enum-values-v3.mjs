import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, copyFile, cp, symlink, realpath, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { verifyEnumExtensionBrowser } from './verification/browser/enum-extensions-browser-v3.mjs';
import {
  enumValueCases,
  enumValueSpecs,
  enumOldConsumer,
  enumValueBrowserEntry
} from '../tests/fixtures/cli/comparison/enum-extensions-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const clean = localGitEnvironment();
if (clean.removedSitesConfigCount) {
  execFileSync(process.execPath, process.argv.slice(1), { env: clean.env, stdio: 'inherit' });
  process.exit(0);
}
const root = path.resolve(import.meta.dirname, '..');
const { values } = parseArgs({
  options: { host: { type: 'string' }, output: { type: 'string' }, sha256: { type: 'string' } }
});
assert.ok(values.host && values.output && values.sha256, 'Pass installed --host, fresh --output and recorded --sha256');
assert.match(values.sha256, /^[a-f0-9]{64}$/u);
const host = await realpath(values.host),
  base = path.resolve(values.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(base);
const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js',
  'src/cli/client-type-surface.js',
  'src/cli/client-type-compare.js',
  'src/cli/client-type-probes.js',
  'src/cli/client-type-report.js'
]);
assert.match(archive.version, /^3\.0\.0-(alpha\.13|rc\.[12])$/u);
assert.equal(archive.sha256, values.sha256);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(host + path.sep));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), sha);
const req = createRequire(path.join(host, 'package.json'));
const cases = enumValueCases();
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  candidate: archive.version,
  sha256: archive.sha256,
  auditedFiles: Object.keys(archive.hashes).length,
  installedHost: host,
  commands: [],
  cases: [],
  completed: false
};
async function run(dir, args, expected = 0) {
  const result = await command(dir, args, path.join(base, 'logs'), expected);
  record.commands.push({ args, code: result.code, expected, log: path.relative(root, result.file) });
  return result;
}
async function tree(dir, prefix = '') {
  const files = {};
  for (const entry of await readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const file = path.join(prefix, entry.name);
    if (entry.isDirectory()) Object.assign(files, await tree(dir, file));
    else files[file] = hash(await readFile(path.join(dir, file)));
  }
  return files;
}
const options = {
  target: 'ES2022',
  module: 'ESNext',
  moduleResolution: 'Bundler',
  strict: true,
  noEmit: true,
  skipLibCheck: false,
  types: [],
  lib: ['ES2022', 'DOM', 'DOM.Iterable']
};
async function consumer(dir, item) {
  await writeFile(path.join(dir, 'old-host.ts'), enumOldConsumer(item));
  await writeFile(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: options, include: ['old-host.ts'] })
  );
}
try {
  await symlink(
    path.join(host, 'node_modules'),
    path.join(base, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  await writeFile(path.join(base, 'package.json'), '{"type":"module","private":true,"packageManager":"pnpm@10.29.2"}');
  for (const item of cases) {
    const dir = path.join(base, item.id);
    await mkdir(dir);
    await symlink(
      path.join(host, 'node_modules'),
      path.join(dir, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    await copyFile(path.join(host, '.gitattributes'), path.join(dir, '.gitattributes'));
    await writeFile(path.join(dir, 'package.json'), '{"type":"module","private":true,"packageManager":"pnpm@10.29.2"}');
    await writeFile(
      path.join(dir, 'nds-api.config.json'),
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
    const specs = enumValueSpecs(item);
    await writeFile(path.join(dir, 'spec.json'), JSON.stringify(specs.before));
    await run(dir, ['exec', 'nds-api', 'pull']);
    await run(dir, ['exec', 'nds-api', 'apply']);
    const before = {
      baseline: await tree(path.join(dir, '.nds-api/baseline')),
      api: await tree(path.join(dir, 'src/api'))
    };
    await cp(path.join(dir, 'src/api'), path.join(base, 'before', item.id, 'src/api'), { recursive: true });
    if (item.hostConsumer) await consumer(dir, item);
    const hostFiles = (await readdir(dir)).filter(file => ['old-host.ts', 'tsconfig.json'].includes(file));
    assert.equal(hostFiles.length, item.hostConsumer ? 2 : 0);
    await writeFile(path.join(dir, 'spec.json'), JSON.stringify(specs.after));
    await run(dir, ['exec', 'nds-api', 'pull']);
    await run(dir, ['exec', 'nds-api', 'diff', '--code', '--format', 'json', '--out', 'value-report.json']);
    const report = JSON.parse(await readFile(path.join(dir, 'value-report.json')));
    const facts = report.findings.filter(fact => fact.scope === 'client' && fact.evidence?.facet === 'public-value');
    assert.equal(report.clientComparison.status, 'complete', JSON.stringify(report.analysis));
    assert.equal(facts.length, item.valueFindings, item.id);
    assert.ok(facts.every(fact => fact.severity === item.severity));
    assert.ok(facts.every(fact => fact.generatedSymbols.every(symbol => !symbol.includes('createop'))));
    if (item.change === 'rename' || item.change === 'remove')
      assert.ok(facts.some(fact => fact.evidence.consumer?.candidateTsCodes.includes(7053)));
    if (!item.hostConsumer) assert.equal(report.hostImpact.status, 'unavailable');
    assert.deepEqual(await tree(path.join(dir, '.nds-api/baseline')), before.baseline);
    assert.deepEqual(await tree(path.join(dir, 'src/api')), before.api);
    // Create the old caller only after the no-consumer report has already been produced.
    if (!item.hostConsumer) await consumer(dir, item);
    await run(dir, ['exec', 'tsc', '-p', 'tsconfig.json']);
    await run(dir, ['exec', 'nds-api', 'apply']);
    const oldErrors = ['rename', 'remove', 'literal', 'unused'].includes(item.change);
    const afterCheck = await run(dir, ['exec', 'tsc', '-p', 'tsconfig.json'], oldErrors ? 2 : 0);
    const codes = [...afterCheck.text.matchAll(/error TS(\d+)/gu)].map(match => Number(match[1]));
    if (item.change === 'rename' || item.change === 'remove') assert.ok(codes.includes(2339));
    if (item.change === 'literal') assert.ok(codes.includes(2322));
    if (item.change === 'unused') assert.ok(codes.includes(2305));
    record.cases.push({
      ...item,
      reportHostFiles: hostFiles,
      before,
      after: { baseline: await tree(path.join(dir, '.nds-api/baseline')), api: await tree(path.join(dir, 'src/api')) },
      valueFacts: facts,
      clientComparison: report.clientComparison,
      hostImpact: report.hostImpact,
      summary: report.summary,
      oldCallerBeforeErrors: 0,
      oldCallerAfterCodes: codes,
      report: path.relative(root, path.join(dir, 'value-report.json'))
    });
    console.log(item.id, facts.length, item.severity, 'old codes', codes.join(','));
  }
  await writeFile(path.join(base, 'probe.ts'), enumValueBrowserEntry(cases));
  await writeFile(
    path.join(base, 'probe-tsconfig.json'),
    JSON.stringify({ compilerOptions: options, include: ['probe.ts'] })
  );
  await run(base, ['exec', 'tsc', '-p', 'probe-tsconfig.json']);
  const viteReq = createRequire(await realpath(path.join(host, 'node_modules/@quasar/app-vite/package.json')));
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
  record.browser = await verifyEnumExtensionBrowser(
    base,
    bundle,
    cases.flatMap(item => ['before', 'after'].map(phase => ({ id: phase + '-' + item.id })))
  );
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log('Installed enum value comparison completed', base);
