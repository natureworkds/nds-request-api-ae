import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { auditClientTarball } from '../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const { values: cli } = parseArgs({
  options: { output: { type: 'string' }, sha256: { type: 'string' }, session: { type: 'string' } }
});
const base = cli.output ?? '.workbuddy/alpha12-signatures-20261127';
await mkdir(base, { recursive: true });
const state = JSON.parse(await readFile(cli.session ?? '.workbuddy/install-v3/session.json', 'utf8'));
assert.equal(state.phase, 'prepared');
const artifact = await auditClientTarball(state.artifact.file);
assert.equal(artifact.sha256, cli.sha256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const contractPath = 'docs/development/request-api-ae-public-api.examples.ts';
const original = await readFile(contractPath, 'utf8');
// Only module addresses change; the original declaration-only file remains frozen.
let contract = original;
for (const [file, suffix] of Object.entries({ core: '', errors: '', auth: '/auth', generated: '/generated' }))
  contract = contract.replaceAll(`./request-api-ae-public-${file}.js`, `quasar-app-extension-nds-request-api${suffix}`);
contract = contract.replace(
  "import { createSseClient, createWsClient } from './request-api-ae-public-streams.js';",
  "import { createSseClient } from 'quasar-app-extension-nds-request-api/sse';\nimport { createWsClient } from 'quasar-app-extension-nds-request-api/ws';"
);
assert.ok(!contract.includes('./request-api-ae-public-'));
const generatedPath = 'tests/fixtures/host/install-signatures-alpha12-v3.ts.txt';
const generated = await readFile(generatedPath, 'utf8');
const quasar = await readFile('tests/fixtures/host/install-quasar-signatures-alpha12-v3.ts.txt', 'utf8');
const result = { version: '1.0', date: '2026-11-27', candidate: artifact, hosts: [], completed: false };
for (const host of state.hosts) {
  for (const [file, expected] of Object.entries(artifact.hashes))
    assert.equal(
      createHash('sha256')
        .update(await readFile(path.join(host.installed, file)))
        .digest('hex'),
      expected
    );
  const ts = createRequire(path.join(host.root, 'package.json'))('typescript');
  const item = {
    ts: host.ts,
    root: host.root,
    installed: host.installed,
    compiler: ts.version,
    clientHashes: artifact.hashes,
    suites: []
  };
  result.hosts.push(item);
  for (const [name, source, skipLibCheck] of [
    ['contract', contract, false],
    ['generated', generated, false],
    ['quasar', quasar, true],
    ['quasar-full', quasar, false]
  ]) {
    const consumer = path.join(host.root, `acceptance-${name}.ts`);
    const options = {
      noEmit: true,
      strict: true,
      skipLibCheck,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      types: []
    };
    async function compile(text) {
      await writeFile(consumer, text);
      const program = ts.createProgram([consumer], options);
      return ts.getPreEmitDiagnostics(program).map(d => ({
        code: d.code,
        file: d.file?.fileName,
        line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : null,
        message: ts.flattenDiagnosticMessageText(d.messageText, '\n')
      }));
    }
    const positive = await compile(source);
    const markers = source.split('\n').flatMap((line, index) => (line.includes('@ts-expect-error') ? [index + 2] : []));
    const negative = await compile(source.replaceAll('@ts-expect-error', '@negative-case'));
    const missing = markers.filter(line => !negative.some(d => d.file === consumer && d.line === line));
    const unrelated = negative.filter(d => d.file !== consumer || !markers.includes(d.line));
    item.suites.push({
      name,
      consumer,
      sourceSha256: createHash('sha256').update(source).digest('hex'),
      positive,
      negative,
      markers,
      missing,
      unrelated,
      options: { strict: true, skipLibCheck, noEmit: true, moduleResolution: 'Bundler' }
    });
    await writeFile(consumer, source);
  }
}
result.completed = result.hosts.every(h =>
  h.suites
    .filter(s => s.name !== 'quasar-full')
    .every(s => s.positive.length === 0 && s.missing.length === 0 && s.unrelated.length === 0 && s.markers.length > 0)
);
result.fullQuasarDeclarations = result.hosts.every(
  h => h.suites.find(s => s.name === 'quasar-full').positive.length === 0
)
  ? '已达标'
  : '未达标';
await writeFile(base + '/types-result.json', JSON.stringify(result, null, 2) + '\n');
console.log(
  JSON.stringify(
    result.hosts.map(h => ({
      ts: h.ts,
      compiler: h.compiler,
      suites: h.suites.map(s => ({
        name: s.name,
        positive: s.positive,
        negatives: s.markers.length,
        missing: s.missing
      }))
    }))
  )
);
assert.equal(result.completed, true, 'Installed consumer contract mismatch; preserve types-result.json');
