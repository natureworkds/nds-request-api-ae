import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const base = path.join(root, '.workbuddy/dev16-stream-20261109');
const controlBase = path.join(root, '.workbuddy/dev16-stream-timing-control-20261109');
const regressionBase = path.join(root, '.workbuddy/dev16-stream-original-regression-20261109');
const read = file => readFile(file, 'utf8');
const clean = value =>
  value
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trimEnd();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function parsed(directory) {
  const raw = await read(path.join(directory, 'browser-run.cli.txt'));
  assert.ok(!raw.includes('### Error'));
  return { raw, data: JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]) };
}
const main = await parsed(base),
  diagnostic = await parsed(controlBase),
  regression = await parsed(regressionBase);
function verifyCycles(data, timing) {
  assert.equal(data.cycles.length, 5);
  for (const [index, cycle] of data.cycles.entries()) {
    assert.equal(cycle.cycle, index);
    assert.equal(cycle.result.run, index + 1);
    const { quota, consumers, ws, sse, send, cross } = cycle.result;
    assert.deepEqual(quota, {
      limit: 16,
      occupied: { sse: 2, ws: 14 },
      rejected17thBeforeTicket: true,
      reused: { sse: 1, ws: 15 }
    });
    assert.deepEqual(consumers, {
      perConnection: 16,
      instanceTotal: 64,
      localAndInstanceRejected: true,
      oneReleasedRegistrationReused: true
    });
    assert.deepEqual(ws.slowConsumers, [
      { kind: 'messages', limit: 128, unit: 'messages', healthyContinued: true },
      { kind: 'bytes', limit: 1048576, unit: 'bytes', healthyContinued: true }
    ]);
    assert.equal(ws.receiveMessageLimit, 262144);
    assert.equal(ws.oversizedReceiveClosed, true);
    assert.deepEqual(sse, {
      lineLimit: 65536,
      messageLimit: 262144,
      atLimitDataPreserved: true,
      overLimitRejected: true,
      comments: 10000,
      explicitStallMs: 150,
      stalledClosedWithoutReconnect: true
    });
    assert.equal(send.messageLimit, 262144);
    assert.equal(send.sendLimit, 1048576);
    assert.equal(send.accepted + send.refused, 24);
    assert.ok(send.accepted > 0 && send.refused > 0);
    assert.ok(send.bufferedAfterBurst > 0 && send.bufferedAfterBurst <= 1048576);
    assert.equal(send.serverBinaryFrames, send.accepted);
    assert.ok(send.oversizeNotSent && send.reusedAfterDrain);
    assert.deepEqual(cross, {
      refreshes: 1,
      http: 2,
      sse: 2,
      tickets: 4,
      independentWsConnections: 2,
      generatedHttpAndSseRecovered: true
    });
    if (timing) {
      assert.ok(cycle.timing.beforeClear > 0);
      assert.equal(cycle.timing.afterClear, 0);
    }
    assert.ok(cycle.heap.usedSize > 0);
  }
}
verifyCycles(main.data, false);
verifyCycles(diagnostic.data, true);
async function network(directory, data) {
  const value = JSON.parse(await read(path.join(directory, 'network.json')));
  assert.equal(value.requests.length, 190);
  assert.equal(value.upgrades, 130);
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(value[key], 0);
  const paths = {
    '/runtime/events': 30,
    '/runtime/ticket': 120,
    '/recovery/events': 10,
    '/recovery/denied': 10,
    '/recovery/ticket': 20
  };
  for (const [route, count] of Object.entries(paths))
    assert.equal(value.requests.filter(row => row.path === route).length, count);
  const accepted = data.cycles.reduce((sum, row) => sum + row.result.send.accepted, 0);
  assert.equal(value.pressure.receivedBinary, accepted);
  assert.equal(value.pressure.sentFrames, 700);
  assert.equal(value.pressure.sseEmissions, 35);
  assert.equal(value.pressure.pauseAcks, 5);
  assert.equal(value.pressure.canaries, 5);
  const log = await read(path.join(directory, 'console.cli.txt'));
  assert.match(log, /Errors: 20, Warnings: 0/u);
  assert.equal((log.match(/Failed to load resource/gu) ?? []).length, 20);
  assert.ok(!log.includes('Uncaught'));
  return { value, log };
}
const mainNetwork = await network(base, main.data),
  controlNetwork = await network(controlBase, diagnostic.data);
const regressionNetwork = JSON.parse(await read(path.join(regressionBase, 'network.json')));
assert.equal(regression.data.rows.length, 4);
assert.equal(regression.data.resources.accepted, 128);
assert.equal(regression.data.resources.admissionRejected, 32);
assert.ok(
  regression.data.resources.streams.sseCapacityAndReuse && regression.data.resources.streams.wsOverflowAndReuse
);
assert.equal(regressionNetwork.upgrades, 2);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(regressionNetwork[key], 0);
const regressionLog = await read(path.join(regressionBase, 'console.cli.txt'));
assert.match(regressionLog, /Errors: 16, Warnings: 0/u);
const prepare = JSON.parse(clean(await read(path.join(base, 'prepare.json'))));
assert.ok(prepare.logs.every(log => log.exitCode === 0));
assert.equal(prepare.sha256, 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328');
const bundle = {};
const names = (await readdir(path.join(base, 'dist/assets'))).sort();
assert.deepEqual((await readdir(path.join(controlBase, 'dist/assets'))).sort(), names);
for (const name of names) {
  const digest = hash(await readFile(path.join(base, 'dist/assets', name)));
  assert.equal(hash(await readFile(path.join(controlBase, 'dist/assets', name))), digest);
  bundle[name] = digest;
}
const heap = data => ({
  baselineAfterGc: data.before.usedSize,
  afterEachCycle: data.cycles.map(c => c.heap.usedSize),
  deltasAfterWarmup: data.cycles.slice(1).map((c, i) => c.heap.usedSize - data.cycles[i].heap.usedSize),
  warmToLastGrowth: data.cycles.at(-1).heap.usedSize - data.cycles[0].heap.usedSize,
  backingStorageAfterEach: data.cycles.map(c => c.heap.backingStorageSize)
});
const timeoutProbe = JSON.parse(await read(path.join(root, '.workbuddy/dev16-stream-regression-stalled.json')));
assert.equal(timeoutProbe.requests.length, 0);
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: prepare.sha256,
  ua: main.data.ua,
  machine: {
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpu: os.cpus()[0]?.model,
    totalMemory: os.totalmem()
  },
  prepare,
  bundle,
  result: main.data,
  network: mainNetwork.value,
  timingControl: {
    result: diagnostic.data,
    network: controlNetwork.value,
    identicalBundle: true,
    changedOnlyMeasurementHistory: true
  },
  heap: {
    main: heap(main.data),
    clearTiming: heap(diagnostic.data),
    conclusion:
      'Both warmed sequences still grow; clearing Resource Timing alone did not remove the observed growth. No retained-owner/leak or production-memory conclusion.'
  },
  regression: { result: regression.data, network: regressionNetwork, reusedOriginalProductionArtifact: true },
  tooling: {
    firstRegressionCliTimeoutMs: 30000,
    timeoutBeforeProtocolRequests: true,
    rootCause: 'unknown',
    processLocalOfflineRetryPassed: true,
    initialControlApprovalTimedOutWithoutExecution: true,
    allowedSingleRetryCompleted: true
  },
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/serve-entry-runtime-v3.mjs',
        'scripts/stream-profile-server-v3.mjs',
        'tests/fixtures/entry-stream-driver-v3.txt',
        'tests/fixtures/entry-stream-timing-control-v3.txt',
        'tests/fixtures/entry-stream-profile-v3.json'
      ].map(async file => [file, hash(await readFile(path.join(root, file)))])
    )
  ),
  pending: [
    '32MiB instance receive-budget saturation/default30s stall',
    'all chunk layouts, Unicode/Blob/send-type and platform combinations',
    'retained-object paths/long-running heap investigation',
    'minimum/stable browser, Windows, SSR-client and real backend push/proxy contracts'
  ],
  scope:
    'Selected P0 defaults and explicit150ms stall; installed alpha.7 real browser, no SDK source/default changes, no CI/publication/push.'
};
const output = path.join(root, 'docs/verification/dev16-stream-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    main.raw +
      '\n\nMAIN CONSOLE\n' +
      mainNetwork.log +
      '\n\nTIMING CONTROL\n' +
      diagnostic.raw +
      '\n\nCONTROL CONSOLE\n' +
      controlNetwork.log +
      '\n\nORIGINAL ARTIFACT REGRESSION\n' +
      regression.raw +
      '\n\nREGRESSION CONSOLE\n' +
      regressionLog +
      '\n\nPREPARE\n' +
      (await read(path.join(root, '.workbuddy/dev16-stream-prepare-20261109.txt')))
  ) + '\n'
);
console.log(
  JSON.stringify({ cycles: 5, controlCycles: 5, protocolHttpPerBatch: 190, wsPerBatch: 130, heap: record.heap })
);
