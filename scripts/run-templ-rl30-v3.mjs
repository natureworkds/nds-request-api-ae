import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import { auditTarball } from './distribution/audit.mjs';
import { entryRuntimeSpec } from '../tests/fixtures/entry-runtime-spec-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [templArg, run, mode = 'capture'] = process.argv.slice(2);
assert.ok(['capture', 'build-only'].includes(mode));
assert.match(run, /^[a-z0-9-]+$/u);
const templ = realpathSync(templArg),
  dir = '.workbuddy/dev16-alpha11-rl30-' + run;
const root = path.resolve(dir),
  host = path.join(root, 'host');
mkdirSync(path.dirname(root), { recursive: true });
mkdirSync(root);
mkdirSync(host);
const read = p => readFileSync(p, 'utf8');
const json = (p, value) => writeFileSync(p, JSON.stringify(value, null, 2) + '\n');
const hash = data => createHash('sha256').update(data).digest('hex');
const env = { ...process.env };
if (env.GIT_CONFIG_COUNT) {
  for (let i = 0; i < Number(env.GIT_CONFIG_COUNT); i++) {
    assert.match(
      env['GIT_CONFIG_KEY_' + i],
      /^(credential|http)\.https:\/\/chatgpt(?:-staging)?\.com\/backend-api\/codex\/sites\/git\/\.(helper|useHttpPath|proactiveAuth|followRedirects)$/u
    );
  }
  for (const k of Object.keys(env)) if (/^GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+)$/u.test(k)) delete env[k];
}
function command(cwd, log, args) {
  const fd = openSync(path.join(root, log + '.log'), 'wx');
  try {
    execFileSync(process.execPath, args, { cwd, env, stdio: ['ignore', fd, fd], timeout: 240000 });
  } finally {
    closeSync(fd);
  }
}
const artifact = path.join(templ, 'vendor/nds-request-api-3.0.0-alpha.11.tgz');
const files = (await auditTarball(artifact)).files
  .filter(f => /^package\/dist\/client\/.*\.js$/u.test(f))
  .map(f => f.slice(8));
const audit = await auditTarball(artifact, files);
assert.equal(audit.sha256, '55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850');
const installed = realpathSync(path.join(templ, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(path.join(templ, 'node_modules') + path.sep));
assert.equal(files.length, 69);
for (const f of files) assert.equal(hash(readFileSync(path.join(installed, f))), audit.hashes[f]);
const git = (...args) => execFileSync('git', ['-C', templ, ...args], { encoding: 'utf8' }).trimEnd();
execFileSync('tar', ['-xf', '-', '-C', host], {
  input: execFileSync('git', ['-C', templ, 'archive', 'HEAD'], { maxBuffer: 100 * 1024 * 1024 })
});
symlinkSync(
  path.join(templ, 'node_modules'),
  path.join(host, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
command(host, 'prepare-host', ['node_modules/@quasar/app-vite/bin/quasar.js', 'prepare']);
const spec = 'rl30-spec.json';
json(path.join(host, spec), entryRuntimeSpec({ retryState: false }));
const cfg = path.join(host, 'nds-api.config.json'),
  config = JSON.parse(read(cfg));
config.sources.push({ id: 'sample', origin: 'backend', spec: { type: 'file', path: spec }, output: 'src/api/sample' });
json(cfg, config);
for (const cmd of ['pull', 'apply'])
  command(host, cmd, ['node_modules/quasar-app-extension-nds-request-api/src/cli/bin.js', cmd, '--source', 'sample']);
const fixture = name => read(path.join('tests/fixtures', name));
for (const [name, from] of Object.entries({
  budget: 'retention-budget',
  quota: 'stream-quota',
  boundary: 'reader-boundary',
  support: 'profile-support',
  inspect: 'control-support'
}))
  writeFileSync(path.join(host, name + '.ts'), fixture('entry-' + from + '-v3.ts.txt'));
const refresh = fixture('entry-matrix-rl37-v3.ts.txt').split('async function runChecks()')[0];
writeFileSync(path.join(host, 'refresh.ts'), refresh + '\nexport { sample };\n');
const storage = fixture('entry-parser-storage-v3.ts.txt').split('async function runChecks()')[0];
writeFileSync(path.join(host, 'shared.ts'), storage + '\nexport { shared };\n');
writeFileSync(path.join(host, 'Rl30Panel.vue'), fixture('templ-rl30-panel.vue.txt'));
const app = path.join(host, 'src/App.vue'),
  source = read(app);
assert.ok(source.includes('<AppProvider>') && source.includes('<script setup lang="ts">'));
writeFileSync(
  app,
  source
    .replace(
      '<script setup lang="ts">',
      `<script setup lang="ts">
import Rl30Panel from '../Rl30Panel.vue';
import { ref } from 'vue';
const mounted = ref(true);`
    )
    .replace('<AppProvider>', '<AppProvider><Rl30Panel v-if="mounted" @close="mounted = false" />')
);
json(path.join(root, 'candidate.json'), {
  templ: git('rev-parse', 'HEAD'),
  sha256: audit.sha256,
  modules: files.length,
  node: process.version,
  generated: hash(readFileSync(path.join(host, 'src/api/sample/sample.ts')))
});
command(host, 'typecheck', ['node_modules/vue-tsc/bin/vue-tsc.js', '--noEmit', '--skipLibCheck']);
for (const ui of ['naive', 'antd']) {
  const dest = path.join(root, ui);
  mkdirSync(dest);
  command(host, 'build-' + ui, ['scripts/test-ui.mjs', ui, 'build']);
  cpSync(path.join(host, 'dist/spa'), path.join(dest, 'dist'), { recursive: true });
  if (mode === 'build-only') {
    json(path.join(dest, 'build.json'), {
      ui,
      indexHtmlSha256: hash(readFileSync(path.join(dest, 'dist/index.html')))
    });
    continue;
  }
  const profile = path.join(dest, 'profile.json');
  json(profile, {
    output: path.join(dir, ui),
    controlPort: 9561,
    streamPressure: true,
    reportResultOnly: true,
    date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
  });
  command(process.cwd(), 'capture-' + ui, ['scripts/run-entry-parity-v3.mjs', profile]);
  const capture = JSON.parse(read(path.join(dest, 'capture.json')));
  assert.equal(capture.result.uiLibrary, ui);
  const net = JSON.parse(read(path.join(dest, 'network.json')));
  assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
  console.log(ui, 'passed', net.requests.length, 'HTTP', net.upgrades, 'WS');
}
