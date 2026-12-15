import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  sourceCommit = 'e87b1f9';
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const files = {},
  logs = [];
async function pin(f, log = false) {
  const bytes = await readFile(path.resolve(root, f));
  files[path.relative(root, path.resolve(root, f))] = hash(bytes);
  if (log) logs.push(f + '\n' + bytes);
  return bytes;
}
const sessionFile = '.workbuddy/alpha10-control-install-session-20261118.json',
  install = await json(sessionFile);
assert.equal(install.version, '3.0.0-alpha.10');
assert.equal(install.phase, 'prepared');
assert.equal(install.hosts.length, 2);
const first = await auditTarball(install.artifact.file);
const modules = first.files
  .filter(f => /^package\/dist\/client\/.*\.js$/u.test(f))
  .map(f => f.slice('package/'.length));
assert.ok(modules.length > 0);
const artifact = await auditTarball(first.file, modules),
  candidate = { version: artifact.version, sha256: artifact.sha256 };
assert.equal(candidate.sha256, '0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40');
assert.equal(
  execFileSync('git', ['diff', sourceCommit, '--name-only', '--', 'ae/'], { cwd: root, encoding: 'utf8' }),
  ''
);
for (const host of install.hosts) {
  assert.ok(Object.values(host.checks).every(Boolean));
  assert.ok(host.root.includes('host with spaces'));
  assert.equal(
    await realpath(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api')),
    host.installed
  );
  assert.ok(host.installed.startsWith(host.root + path.sep));
  assert.equal(hash(await readFile(path.join(host.root, 'vendor/request.tgz'))), candidate.sha256);
  for (const [f, d] of Object.entries(artifact.hashes)) {
    assert.equal(hash(await readFile(path.join(host.installed, f))), d);
    assert.equal(hash(await readFile(path.join(root, 'ae', f))), d);
  }
  await pin(path.join(host.root, 'pnpm-lock.yaml'));
  await pin(path.join(host.root, 'src/typed-usage.ts'));
}
async function installLogs(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) await installLogs(f);
    else if (e.name.endsWith('.txt')) await pin(f, true);
  }
}
await installLogs(install.logs);
await pin(sessionFile);
const groups = [];
function zero(s) {
  for (const k of ['retained', 'sharedWork', 'active', 'connections', 'consumers', 'bytes']) assert.equal(s[k], 0);
  for (const o of Object.values(s.origins)) for (const v of Object.values(o)) assert.equal(v, 0);
}
for (const kind of ['rl09', 'rl10']) {
  const profileFile = 'tests/fixtures/resources/profiles/entry-alpha10-' + kind + '-profile-v3.json';
  const { prep, capture, base } = await verifyPreparedProfile(root, profileFile, candidate),
    network = await json(path.join(base, 'network.json'));
  assert.equal(capture.result.cycles.length, 3);
  assert.equal(capture.exceptions.length, 0);
  for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[k], 0);
  assert.equal(network.controlCases.active, 0);
  if (kind === 'rl09') {
    assert.equal(network.requests.length, 816);
    assert.equal(network.upgrades, 33);
    assert.equal(capture.log.length, 390);
    assert.ok(capture.log.every(x => x.source === 'network' && x.text.includes('401')));
    assert.deepEqual(network.controlCases, { started: 27, completed: 27, cancelled: 0, peak: 8, active: 0, keys: [] });
    for (const c of capture.result.cycles) {
      const r = c.recovery,
        g = c.global,
        h = c.hostPolicy;
      assert.equal(r.results, 128);
      assert.equal(r.refreshes, 1);
      assert.equal(r.sdkPeak, 8);
      assert.equal(r.full.retained, 128);
      assert.equal(r.waiting.sharedWork, 3);
      assert.equal(r.waiting.origins.backend.control, 2);
      assert.equal(g.verdict, 'passed');
      assert.equal(g.full.sharedWork, 8);
      assert.equal(g.full.connections, 8);
      assert.equal(g.firstSettled.sharedWork, 7);
      assert.equal(g.firstSettled.connections, 8);
      assert.equal(g.refill.sharedWork, 8);
      assert.equal(g.refill.connections, 9);
      assert.equal(g.successfulAtFull, 9);
      assert.equal(g.open.connections, 9);
      assert.equal(g.open.sharedWork, 0);
      assert.equal(g.limit.errorCode, 'API_SHARED_WORK_LIMIT');
      assert.equal(g.limit.resource.limit, 8);
      assert.equal(h.error.errorCode, 'API_RESPONSE_POLICY_INVALID');
      assert.equal(h.retained.sharedWork, 1);
      assert.equal(h.draining.sharedWork, 1);
      assert.equal(h.policies, 1);
      zero(r.counters);
      zero(g.counters);
      zero(h.counters);
    }
  } else {
    assert.equal(network.requests.length, 51);
    assert.equal(network.upgrades, 6);
    assert.equal(capture.log.length, 6);
    assert.equal(capture.log.filter(x => x.text.includes('403')).length, 3);
    assert.equal(capture.log.filter(x => x.text.includes('WebSocket connection')).length, 3);
    assert.deepEqual(network.controlCases, { started: 21, completed: 3, cancelled: 18, peak: 1, active: 0, keys: [] });
    for (const c of capture.result.cycles) {
      assert.equal(c.live.sse.retained, 0);
      assert.equal(c.live.sse.origins.backend.inFlight, 0);
      assert.equal(c.live.open.connections, 2);
      assert.equal(c.live.open.sharedWork, 0);
      assert.equal(c.live.liveBeyondHttpDeadlineMs, 650);
      assert.equal(c.sse.length, 5);
      assert.equal(c.tickets.length, 6);
      for (const x of [...c.sse, ...c.tickets]) zero(x.released);
      assert.equal(c.tickets.find(x => x.kind === 'reject').error.errorCode, 'AUTH_FORBIDDEN');
      assert.equal(c.tickets.find(x => x.kind === 'handshake').error.errorCode, 'API_NETWORK_FAILED');
      zero(c.live.counters);
      zero(c.priority.counters);
    }
  }
  const typesFile = 'docs/verification/dev16-alpha10-' + kind + '-types-20261118.json',
    types = await json(typesFile);
  assert.ok(types.completed);
  assert.equal(types.negativeCasesPerGroup, 7);
  assert.equal(types.groups.length, 1);
  assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
  for (const [f, d] of Object.entries(types.groups[0].productionHashes))
    assert.equal(hash(await readFile(path.join(base, f))), d);
  for (const f of [
    profileFile,
    typesFile,
    ...['prepare.json', 'capture.json', 'network.json'].map(f => path.join(base, f)),
    ...Object.keys(prep.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
  ])
    await pin(f);
  for (const suffix of ['prepare-final', 'capture', 'types'])
    await pin('.workbuddy/alpha10-control-' + kind + '-' + suffix + '-20261118.log', true);
  groups.push({ kind, prepare: prep, capture, network, types });
}
const bootProfileFile = 'tests/fixtures/platform/candidate-alpha10-boot-profile-v3.json',
  bootProfile = await json(bootProfileFile),
  boot = await json(bootProfile.output + '/result.json');
assert.ok(boot.completed && boot.stopped);
assert.equal(boot.servicePhase, 'stopped');
assert.equal(boot.candidate.sha256, candidate.sha256);
for (const group of groups) assert.equal(group.capture.browser.product, boot.browser.product);
assert.deepEqual(
  boot.hosts.map(h => [h.language, h.generated, h.factory, h.defaultInstanceUnchanged]),
  [
    ['TS', 'v1', 'isolated', true],
    ['JS', 'v1', 'isolated', true]
  ]
);
assert.equal(boot.requests.length, 4);
assert.equal(boot.exceptions.length, 0);
for (const f of [bootProfileFile, bootProfile.output + '/result.json']) await pin(f);
await pin(bootProfile.output + '/server.txt', true);
const oldFile = 'docs/verification/dev16-alpha9-rl09-10-20261118.json',
  old = await json(oldFile);
assert.equal(old.verdict, 'not-met');
assert.equal(
  hash(await readFile(path.join(root, oldFile))),
  hash(execFileSync('git', ['show', '047b8e2:' + oldFile], { cwd: root }))
);
assert.equal(
  (
    await auditTarball(
      path.join(root, '.workbuddy/platform-alpha9-ssr-20261116/SSR host with spaces/vendor/request.tgz')
    )
  ).sha256,
  old.candidate.sha256
);
await pin(oldFile);
const recheckFile = 'tests/fixtures/resources/profiles/entry-alpha9-control-recheck-profile-v3.json';
const recheck = await verifyPreparedProfile(root, recheckFile, old.candidate);
const recheckNetwork = await json(path.join(recheck.base, 'network.json'));
assert.equal(recheck.capture.browser.product, boot.browser.product);
assert.equal(recheckNetwork.requests.length, 813);
assert.equal(recheckNetwork.upgrades, 27);
assert.equal(recheck.capture.result.cycles.length, 3);
for (const c of recheck.capture.result.cycles) {
  assert.equal(c.global.verdict, 'not-met');
  assert.equal(c.global.counterexample.errorCode, 'API_SHARED_WORK_LIMIT');
  zero(c.global.counters);
}
for (const f of [
  recheckFile,
  ...['prepare.json', 'capture.json', 'network.json'].map(f => path.join(recheck.base, f)),
  'docs/verification/dev16-alpha9-control-recheck-types-20261118.json'
])
  await pin(f);
for (const kind of ['prepare', 'capture', 'types'])
  await pin('.workbuddy/alpha10-control-old-recheck-' + kind + '-20261118.log', true);
const portFile = '.workbuddy/alpha10-control-ports-20261118.json',
  ports = await json(portFile);
assert.ok(ports.completed && ports.results.length === 5 && ports.results.every(p => p.availableAfterOwnedShutdown));
await pin(portFile);
const before = (await pin('.workbuddy/alpha10-control-before-20261118.log', true)).toString();
assert.match(before, /# pass 1\s+# fail 2/u);
const rebuild = (await pin('.workbuddy/alpha10-control-rebuild-20261118.log', true)).toString();
assert.match(rebuild, /# tests 659\s+# suites 0\s+# pass 659\s+# fail 0\s+# cancelled 0\s+# skipped 0/u);
const ws = (await pin('.workbuddy/alpha10-control-ws-20261118.log', true)).toString();
assert.match(ws, /# tests 31\s+# suites 0\s+# pass 31\s+# fail 0/u);
const failedPrepare = (await pin('.workbuddy/alpha10-control-rl09-prepare-20261118.log', true)).toString();
assert.match(failedPrepare, /TS2578/u);
assert.match(failedPrepare, /responseProtocol/u);
for (const suffix of ['build', 'source', 'install', 'boot'])
  await pin('.workbuddy/alpha10-control-' + suffix + '-20261118.log', true);
await pin('.workbuddy/alpha10-control-governance-20261118.log', true);
for (const f of [
  'scripts/verification/records/resources/record-control-candidate-v3.mjs',
  'scripts/run-installed-boot-v3.mjs',
  'scripts/verify-install-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/control-profile-server-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/runtime/ws-v3-control-work.test.mjs',
  'ae/src/client/core/http/response.ts',
  'ae/src/client/core/http/request.ts',
  'ae/src/client/core/http/request-input.ts',
  'ae/src/client/streams/ws-ticket.ts',
  'ae/README.md',
  'ae/package.json',
  'package.json'
])
  await pin(f);
const record = {
  version: 1,
  date: '2026-11-18',
  sourceCommit,
  candidate,
  artifact,
  install,
  groups,
  boot,
  oldCandidateRecheck: { candidate: old.candidate, capture: recheck.capture, network: recheckNetwork },
  ports,
  files,
  verdict: 'fixed local control/transfer samples passed; full acceptance incomplete',
  regression: {
    before: { passed: 1, failed: 2 },
    wsPassed: 31,
    rebuildPassed: 659,
    skipped: 0,
    sharedHttpTypeNegatives: 14,
    privateOptionTypeNegative: 1
  },
  boundary:
    'New alpha.10 packed once, actual fresh JS/TS install/prepare/invoke/types/build and Chrome auto boot/generated/factory4HTTP. Same tarball generated RL09/10 x3:867HTTP/39WS. Default8 full ticket settlement fixed, host async illegal-policy work remains draining through destroy until actual settlement. Read-only private ABI; two HTTP1 endpoints; no templ/new candidate HMR/manual/uninstall/SSR/multi-app/platform/heap/long soak/backend blanket acceptance. Existing alpha.9 failure/archive bytes unchanged. Initial strict negative-directive placement failure retained. No CI/push/publication.'
};
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replaceAll('/Users/bobliuhuan', '<HOME>')
    .replace(/(ticket=)[^&\s"'\\]+/gu, '$1<redacted>')
    .replace(/(connectionId=)[^&\s"'\\]+/gu, '$1<redacted>');
const stem = path.join(root, 'docs/verification/dev16-alpha10-control-20261118');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    version: candidate.version,
    sha256: candidate.sha256,
    modules: modules.length,
    freshHosts: 2,
    bootHttp: 4,
    rlHttp: 867,
    ws: 39,
    rounds: 3,
    rebuild: 659,
    sharedTypeNegatives: 14,
    privateOptionNegative: 1,
    oldFailurePreserved: true
  })
);
