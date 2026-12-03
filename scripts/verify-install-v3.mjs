import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { root, pnpm, run } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { createRebuildHost, setupSource } from './distribution/rebuild-host.mjs';
import { auditTarball } from './distribution/audit.mjs';
assert.equal(process.versions.node, '22.22.2');
assert.equal(run(pnpm, ['--version'], root, true), '10.29.2');
const base = path.join(root, '.workbuddy/install-v3');
await mkdir(base, { recursive: true });
const metadata = JSON.parse(await readFile(path.join(root, 'ae/package.json'), 'utf8'));
// Keep dependency paths below Windows' legacy package lookup limit while retaining spaces.
const directory = path.join(root, '.workbuddy', `i-${Date.now()}`);
await mkdir(directory, { recursive: true });
const logs = path.join(directory, 'logs'),
  artifacts = path.join(base, metadata.version, 'artifacts');
await mkdir(artifacts, { recursive: true });
const supplied = process.argv.slice(2).find(arg => arg !== '--');
if (!supplied && (await readdir(artifacts)).some(f => f.endsWith('.tgz')))
  throw new Error(
    'A candidate version is already packed. Reuse its recorded artifact or increment the alpha version before repacking.'
  );
if (!supplied) {
  await command(root, ['build:client'], logs);
  await command(root, ['check:integration'], logs);
  await command(root, ['--dir', 'ae', 'pack', '--pack-destination', artifacts], logs);
}
const tarball = supplied
  ? path.resolve(supplied)
  : path.join(
      artifacts,
      (await readdir(artifacts)).find(f => f.endsWith('.tgz'))
    );
const artifact = await auditTarball(tarball);
assert.equal(artifact.version, metadata.version);
const ports = new Set();
async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  if (ports.has(port)) return freePort();
  ports.add(port);
  return port;
}
const state = {
  version: metadata.version,
  artifact,
  backendPort: await freePort(),
  directory,
  logs,
  hosts: [],
  phase: 'preparing',
  commands: []
};
await writeFile(path.join(base, 'session.json'), JSON.stringify(state, null, 2) + '\n');
for (const ts of [true, false]) {
  const host = path.join(directory, ts ? 'TS host' : 'JS host'),
    port = await freePort();
  await createRebuildHost(host, tarball, ts, port, state.backendPort);
  const item = {
    root: host,
    ts,
    port,
    url: `http://127.0.0.1:${port}`,
    checks: {},
    logs: path.join(logs, ts ? 'ts' : 'js')
  };
  state.hosts.push(item);
  console.log(`Installing real tarball in ${ts ? 'TS' : 'JS'} host`);
  const install = await command(host, ['install', '--no-frozen-lockfile'], item.logs);
  state.commands.push({ stage: 'install/first-prepare', ts, log: install.file, code: install.code });
  item.checks.firstPrepare = true;
  await assert.rejects(readFile(path.join(host, `src/nds-request.config.${ts ? 'ts' : 'js'}`)), { code: 'ENOENT' });
  const missing = await command(host, ['exec', 'quasar', 'build'], item.logs, 'failure');
  assert.match(missing.text, /缺少src\/nds-request.config/);
  item.checks.missingStageCheck = true;
  for (let i = 0; i < 2; i++) await command(host, ['exec', 'quasar', 'ext', 'invoke', 'nds-request-api'], item.logs);
  const configFile = path.join(host, `src/nds-request.config.${ts ? 'ts' : 'js'}`);
  assert.match(await readFile(configFile, 'utf8'), /origins: \[\]/);
  await writeFile(configFile, setupSource(ts));
  const bytes = await readFile(configFile);
  await command(host, ['exec', 'quasar', 'ext', 'invoke', 'nds-request-api'], item.logs);
  assert.deepEqual(await readFile(configFile), bytes);
  item.checks.invokePreserves = true;
  await command(host, ['exec', 'nds-api', 'pull'], item.logs);
  await command(host, ['exec', 'nds-api', 'apply'], item.logs);
  await writeFile(
    path.join(host, 'src/typed-usage.ts'),
    `import {api} from './api';
import {defineNdsRequestConfig} from 'quasar-app-extension-nds-request-api/quasar';
async function types(){const value=await api.sample.default.read();value.value satisfies string;
// @ts-expect-error generated response value is a string
value.value satisfies number;}
defineNdsRequestConfig({mode:'manual'});
// @ts-expect-error manual never receives configure
defineNdsRequestConfig({mode:'manual',configure(){return {origins:[]};}});
void types;
`
  );
  await command(host, ['typecheck'], item.logs);
  await command(host, ['build'], item.logs);
  item.checks.generatedTypesAndBuild = true;
  const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(installed.startsWith(host + path.sep));
  assert.equal(JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8')).version, metadata.version);
  assert.equal(
    createHash('sha256')
      .update(await readFile(path.join(host, 'vendor/request.tgz')))
      .digest('hex'),
    artifact.sha256
  );
  item.installed = installed;
  item.configFile = configFile;
  await writeFile(path.join(base, 'session.json'), JSON.stringify(state, null, 2) + '\n');
}
state.phase = 'prepared';
await writeFile(path.join(base, 'session.json'), JSON.stringify(state, null, 2) + '\n');
console.log(
  JSON.stringify({
    version: state.version,
    sha256: artifact.sha256,
    hosts: state.hosts.map(h => h.url),
    phase: state.phase
  })
);
