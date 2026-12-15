import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const { values } = parseArgs({
  options: { host: { type: 'string' }, output: { type: 'string' }, sha256: { type: 'string' } }
});
assert.ok(values.host && values.output, 'Pass --host and a fresh --output inside AE/.workbuddy');
const host = await realpath(values.host);
const output = path.resolve(values.output);
assert.ok(output.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(output);
const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
assert.equal(
  archive.sha256,
  values.sha256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590'
);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), sha);
const ts = createRequire(path.join(host, 'package.json'))('typescript');
const options = {
  noEmit: true,
  strict: true,
  skipLibCheck: false,
  types: [],
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler
};
async function compile(name, source, extra = {}) {
  const file = path.join(host, '.nds-check-' + name + '.ts');
  const compiler = ts.createCompilerHost({ ...options, ...extra });
  const originalRead = compiler.readFile.bind(compiler);
  const originalExists = compiler.fileExists.bind(compiler);
  const originalSource = compiler.getSourceFile.bind(compiler);
  compiler.readFile = f => (path.resolve(f) === file ? source : originalRead(f));
  compiler.fileExists = f => path.resolve(f) === file || originalExists(f);
  compiler.getSourceFile = (f, language, onError, create) =>
    path.resolve(f) === file
      ? ts.createSourceFile(f, source, language, true)
      : originalSource(f, language, onError, create);
  const program = ts.createProgram([file], { ...options, ...extra }, compiler);
  return ts.getPreEmitDiagnostics(program).map(d => ({
    code: d.code,
    file: d.file ? path.relative(host, d.file.fileName) : null,
    line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : null,
    message: ts.flattenDiagnosticMessageText(d.messageText, '\n')
  }));
}
const positive = await readFile(path.join(root, 'tests/fixtures/host/quasar-full-types-positive-v3.ts.txt'), 'utf8');
const worker = await readFile(path.join(root, 'tests/fixtures/host/quasar-full-types-worker-v3.ts.txt'), 'utf8');
const expected = positive.split('\n').flatMap((line, i) => (line.includes('@ts-expect-error') ? [i + 2] : []));
const result = {
  date: new Date().toISOString(),
  platform: process.platform,
  node: process.version,
  typescript: ts.version,
  candidate: archive.sha256,
  modules: Object.keys(archive.hashes).length,
  compiler: { strict: true, skipLibCheck: false, types: [] },
  quasarOnly: await compile(
    'quasar',
    "import type {BootCallback} from '@quasar/app-vite'; export type Context=Parameters<BootCallback>[0];"
  ),
  positive: await compile('positive', positive),
  negative: await compile('negative', positive.replaceAll('@ts-expect-error', '@negative-case')),
  worker: await compile('worker', worker, { lib: ['lib.es2022.d.ts', 'lib.webworker.d.ts'] }),
  expectedNegativeLines: expected
};
result.passed =
  result.quasarOnly.length === 0 &&
  result.positive.length === 0 &&
  result.worker.length === 0 &&
  result.negative.length === expected.length &&
  expected.every(line => result.negative.some(d => d.file === '.nds-check-negative.ts' && d.line === line));
await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(
  JSON.stringify({
    passed: result.passed,
    quasar: result.quasarOnly.length,
    positive: result.positive.length,
    negative: result.negative.length,
    worker: result.worker.length,
    expected: expected.length
  })
);
assert.ok(result.passed, 'Full declaration checks failed; inspect preserved result.json');
