import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  base = path.join(root, '.workbuddy/dev16-retention-20261109');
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
const data = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
assert.deepEqual(data.result.budget, {
  defaultInstanceBytes: 33554432,
  explicitConsumerBytes: 67108864,
  queuedFrames: 128,
  frameBytes: 262144,
  atLimitOpen: true,
  excessBytesRejected: 262144,
  affectedHandleClosed: true,
  sameInstancePeerAlive: true,
  otherInstanceAlive: true,
  capacityReused: true
});
const stall = data.result.stall;
assert.equal(stall.configuredOverride, false);
assert.equal(stall.defaultLimitMs, 30000);
assert.ok(stall.elapsedMs >= 29900 && stall.elapsedMs <= 40000);
assert.ok(stall.checkpoints.some(row => row.elapsedMs >= 29000 && row.blocked === 'open'));
assert.ok(stall.checkpoints.every(row => row.idle === 'open'));
assert.ok(stall.blockedClosed && stall.idleStayedOpenAndDelivered && stall.gapPossible);
assert.equal(stall.sourceId, 'sample');
assert.equal(stall.operation, 'events');
const network = JSON.parse(await read('network.json'));
assert.equal(network.requests.length, 6);
assert.equal(network.upgrades, 4);
assert.equal(network.pressure.sentFrames, 130);
assert.equal(network.pressure.sseEmissions, 2);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const log = await read('console.cli.txt');
assert.match(log, /Errors: 0, Warnings: 0/u);
const prepare = JSON.parse(clean(await read('prepare.json')));
assert.ok(prepare.logs.every(row => row.exitCode === 0));
const invocation = JSON.parse(await read('browser-invocation.json'));
assert.equal(invocation.node, 'v22.22.2');
assert.ok(invocation.resultSaved && invocation.processLocalOffline);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(invocation.driverSha256, digest(await readFile(path.join(root, invocation.driverFile))));
for (const [file, hash] of Object.entries(prepare.fixtures)) {
  assert.equal(digest(await readFile(path.join(root, 'tests/fixtures/resources/cases', file))), hash, file);
}
const heapDirectory = path.join(root, '.workbuddy/dev16-heap-20261109');
const heapFiles = await readdir(heapDirectory);
assert.ok(!heapFiles.some(file => file.endsWith('.heapsnapshot')));
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: prepare.sha256,
  ua: data.ua,
  machine: { platform: os.platform(), release: os.release(), arch: os.arch(), cpu: os.cpus()[0]?.model },
  browserInvocation: invocation,
  prepare,
  result: data.result,
  network,
  heapRetainers: {
    status: 'not-verified',
    processExecuted: false,
    rawSnapshots: 0,
    reason:
      'Automatic approval review failed due to usage limit; reviewer explicitly said action not executed and not a safety determination. No bypass or retry of the blocked action.',
    preparedDriverOnly: true
  },
  pending: [
    'heap snapshot acquisition/retainer paths and remaining positive heap trend',
    'minimum/stable browsers, Windows, SSR-client, background/suspend clock behavior',
    'long-running/all protocol-layout and mixed-pressure production calibration'
  ],
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/run-profile-browser-v3.mjs',
        'scripts/verification/resources/stream-profile-server-v3.mjs',
        'tests/fixtures/resources/cases/entry-retention-driver-v3.txt',
        'tests/fixtures/resources/cases/entry-heap-snapshot-v3.txt'
      ].map(async file => [
        file,
        createHash('sha256')
          .update(await readFile(path.join(root, file)))
          .digest('hex')
      ])
    )
  ),
  scope:
    'Installed alpha.7 / real Chrome selected32MiB instance budget with explicit64MiB consumer limit, and default30s foreground stall. No SDK/default changes, no heap-owner conclusion, no CI/publication/push.'
};
const output = path.join(root, 'docs/verification/dev16-retention-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\nCONSOLE\n' +
      log +
      '\n\nPREPARE\n' +
      (await readFile(path.join(root, '.workbuddy/dev16-retention-prepare-20261109.txt'), 'utf8'))
  ) + '\n'
);
console.log(
  JSON.stringify({
    instanceBytes: 33554432,
    stallMs: stall.elapsedMs,
    http: 6,
    upgrades: 4,
    heap: record.heapRetainers.status
  })
);
