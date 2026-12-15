import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const base = path.join(root, '.workbuddy/dev16-total-20261109');
const read = file => readFile(path.join(base, file), 'utf8');
const clean = value =>
  value
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trimEnd();
const raw = await read('browser-run.cli.txt');
assert.ok(!raw.includes('### Error'));
const browser = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
const { total, recovery } = browser.result;
assert.deepEqual(total, {
  origins: 5,
  attemptsPerOrigin: 110,
  attempted: 550,
  acceptedAtOnce: 512,
  rejectedInitially: 38,
  cancelledInitiallyAccepted: 512,
  oneReleasedSlotReused: true,
  secondExcessRejected: true,
  originReuse: 5,
  instanceIsolation: true
});
assert.deepEqual(recovery.capacity, {
  defaultLimit: 8,
  refreshStarts: 9,
  hostCallbackPeak: 8,
  cancelledWaiters: 8,
  expiredStillRunning: 8,
  overCapacityRejectedBeforeAndAfterTimeout: true,
  oneActualSettlementEnabledReuse: true,
  completed: 9,
  publications: 1
});
assert.deepEqual(recovery.singleFlight, { waiters: 2, refreshes: 1, oneCancelledOneReplayed: true });
assert.deepEqual(recovery.contexts, {
  defaultLimit: 64,
  failedRecords: 64,
  rejected65th: true,
  stickyFailurePreserved: true,
  explicitInvalidationEnabledReuse: true,
  refreshes: 65,
  listenersAfterDestroy: 0
});
assert.deepEqual(recovery.destroy, {
  runningAfterDestroy: 1,
  completedAfterLateSettlement: 1,
  latePublicationPrevented: true,
  listenersAfterDestroy: 0
});
const network = JSON.parse(await read('network.json'));
for (const key of ['activeHttp', 'activeSse', 'activeWs', 'upgrades']) assert.equal(network[key], 0);
const rows = network.requests,
  holds = rows.filter(row => row.path.endsWith('/hold'));
assert.ok(holds.length >= 1 && holds.length <= 41);
assert.ok(!rows.some(row => row.batch === 'must-not-arrive'));
assert.equal(rows.filter(row => row.path.endsWith('/echo')).length, 7);
assert.equal(rows.filter(row => row.path === '/other/echo').length, 2);
assert.ok(network.peakHttp >= 1 && network.peakHttp <= 40);
const denied = rows.filter(row => row.path === '/recovery/denied');
assert.equal(denied.length, 81);
assert.equal(denied.filter(row => row.credential === 'old').length, 79);
assert.equal(denied.filter(row => row.credential === 'fresh').length, 2);
for (const [scenario, count] of Object.entries({
  capacity: 8,
  'reused-work': 2,
  'single-flight-a': 1,
  'single-flight-b': 2,
  'context-record': 67,
  'destroy-work': 1
}))
  assert.equal(denied.filter(row => row.scenario === scenario).length, count, scenario);
assert.ok(!rows.some(row => ['blocked-before-timeout', 'blocked-after-timeout'].includes(row.scenario)));
assert.equal(rows.length, holds.length + 88);
const consoleLog = await read('console.cli.txt');
assert.match(consoleLog, /Errors: 79, Warnings: 0/u);
assert.equal((consoleLog.match(/Failed to load resource/gu) ?? []).length, 79);
assert.ok(!consoleLog.includes('Uncaught'));
const heap = browser.heap;
assert.ok(heap.samples.length >= 2);
assert.ok(
  heap.samples.every(
    (sample, index) => sample.usedSize > 0 && (!index || sample.elapsedMs >= heap.samples[index - 1].elapsedMs)
  )
);
const heapSummary = {
  samples: heap.samples.length,
  baselineAfterGcUsedBytes: heap.before.usedSize,
  observedMaximumUsedBytes: Math.max(...heap.samples.map(sample => sample.usedSize)),
  afterGcUsedBytes: heap.after.usedSize,
  retainedDeltaBytes: heap.after.usedSize - heap.before.usedSize,
  method: heap.method,
  conclusion:
    'Single intrusive sampled run; retained delta is reported, exact peak/heap ownership/leak or production capacity not established.'
};
const prepare = JSON.parse(clean(await read('prepare.json')));
assert.equal(prepare.version, 2);
assert.equal(Object.keys(prepare.generated).length, 5);
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const firstPrepare = clean(
  await readFile(path.join(root, '.workbuddy/dev16-total-first-prepare-20261109.txt'), 'utf8')
);
assert.ok(firstPrepare.includes('committed: apply') && firstPrepare.includes('TS2367'));
const installed = await realpath(path.join(base, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.includes('@file+vendor+nds-request-api-3.0.0-alpha.7.tgz'));
const regressionBase = path.join(root, '.workbuddy/dev16-runtime-regression-20261109');
const regressionRaw = await readFile(path.join(regressionBase, 'browser-run.cli.txt'), 'utf8');
assert.ok(!regressionRaw.includes('### Error'));
const regression = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(regressionRaw)[1]);
assert.equal(regression.result.rows.length, 4);
assert.equal(regression.result.resources.accepted, 128);
assert.equal(regression.result.resources.admissionRejected, 32);
assert.equal(regression.result.resources.abortRejected, 128);
assert.equal(regression.result.resources.streams.wsOverflowAndReuse, true);
assert.equal(regression.result.resources.streams.sseCapacityAndReuse, true);
const regressionNetwork = JSON.parse(await readFile(path.join(regressionBase, 'network.json'), 'utf8'));
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(regressionNetwork[key], 0);
assert.equal(regressionNetwork.upgrades, 2);
const regressionConsole = await readFile(path.join(regressionBase, 'console.cli.txt'), 'utf8');
assert.match(regressionConsole, /Errors: 16, Warnings: 0/u);
const regressionPrepare = JSON.parse(clean(await readFile(path.join(regressionBase, 'prepare.json'), 'utf8')));
assert.ok(regressionPrepare.logs.every(log => log.exitCode === 0));
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: prepare.sha256,
  ua: browser.ua,
  machine: {
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpu: os.cpus()[0]?.model,
    totalMemory: os.totalmem()
  },
  installed: clean(installed),
  prepare,
  result: browser.result,
  regression: {
    prepare: regressionPrepare,
    result: regression.result,
    network: regressionNetwork,
    scope:
      'Independent output/logs; original single-source entry/128/SSE/WS fixture rerun after shared tooling refactor. Historical evidence unchanged.'
  },
  network,
  heapSummary,
  heapSamples: heap,
  scope:
    'Installed alpha.7 generated API and real Chrome; 512/8/64 defaults tested through public behavior. No SDK/private state imports, default changes, CI, publication or push.',
  pending: [
    'eight occupied native network slots per origin; five logical origins share the main authority',
    'complete P0 stream byte/send-pressure and cross-protocol load',
    'long-running/repeated heap and retained-owner investigation',
    'minimum/stable browsers, Windows, SSR-client and real backend auth protocols'
  ],
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/prepare-entry-runtime-v3.mjs',
        'scripts/serve-entry-runtime-v3.mjs',
        'tests/fixtures/resources/profiles/entry-total-profile-v3.json',
        'tests/fixtures/resources/cases/entry-total-driver-v3.txt'
      ].map(async file => [
        file,
        createHash('sha256')
          .update(await readFile(path.join(root, file)))
          .digest('hex')
      ])
    )
  )
};
const output = path.join(root, 'docs/verification/dev16-total-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\nCONSOLE\n' +
      consoleLog +
      '\n\nPREPARE\n' +
      (await readFile(path.join(root, '.workbuddy/dev16-total-prepare-20261109.txt'), 'utf8')) +
      '\n\nFIRST STRICT COMPILE (FAILED BEFORE BROWSER)\n' +
      firstPrepare +
      '\n\nISOLATED ORIGINAL DATASET REGRESSION\n' +
      regressionRaw +
      '\n\nREGRESSION CONSOLE\n' +
      regressionConsole +
      '\n\nREGRESSION PREPARE\n' +
      (await readFile(path.join(root, '.workbuddy/dev16-runtime-regression-prepare-20261109.txt'), 'utf8'))
  ) + '\n'
);
console.log(
  JSON.stringify({
    http: rows.length,
    heldRequests: holds.length,
    heldHttpPeak: network.peakHttp,
    recoveryRequests: denied.length,
    heapSummary
  })
);
