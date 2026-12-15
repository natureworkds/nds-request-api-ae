import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const base = path.join(root, '.workbuddy/dev16-runtime-20261109');
const read = file => readFile(path.join(base, file), 'utf8');
const clean = text =>
  text
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trimEnd();
const raw = await read('browser-run.cli.txt');
assert.ok(!raw.includes('### Error'));
const browser = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
const result = browser.result;
assert.deepEqual(
  result.rows.map(row => row.name),
  ['static', 'source', 'dynamic', 'factory']
);
assert.ok(result.rows.every(row => row.sourceId === 'sample' && row.checks === 12));
assert.equal(result.concurrentLoads, 24);
assert.equal(result.physicalLoaderCalls, 1);
assert.deepEqual(result.states, { normal: 'destroyed', explicit: 'destroyed' });
assert.equal(result.resources.burst, 160);
assert.equal(result.resources.accepted, 128);
assert.equal(result.resources.admissionRejected, 32);
assert.equal(result.resources.abortRejected, 128);
assert.equal(result.resources.reuseCycles, 3);
assert.equal(result.resources.authRequirementFailClosed, true);
assert.equal(result.resources.streams.sseCapacityAndReuse, true);
assert.equal(result.resources.streams.wsOverflowAndReuse, true);
assert.equal(result.resources.streams.destroyClosedServerConnections, true);
const network = JSON.parse(await read('network.json'));
assert.equal(network.activeHttp, 0);
assert.equal(network.activeSse, 0);
assert.equal(network.activeWs, 0);
assert.equal(network.peakSse, 2);
assert.equal(network.upgrades, 2);
assert.ok(network.peakHttp >= 1 && network.peakHttp <= 8);
const rows = network.requests;
const p0 = rows.filter(row => row.batch === 'p0');
assert.ok(p0.length >= 1 && p0.length <= 8);
assert.equal(rows.length, 54 + p0.length);
for (const [suffix, count] of Object.entries({
  echo: 17,
  anonymous: 4,
  failure: 8,
  denied: 4,
  malformed: 4,
  write: 4,
  events: 3,
  ticket: 2
}))
  assert.equal(rows.filter(row => row.path.endsWith('/' + suffix)).length, count, suffix);
assert.ok(!rows.some(row => row.label === 'must-not-send' || row.label === 'stale' || row.label === 'not-ready'));
for (const name of ['static', 'source', 'dynamic', 'factory']) {
  const prefix = name === 'factory' ? '/other/' : '/runtime/';
  const echo = rows.filter(row => row.label === name);
  assert.equal(echo.length, 4);
  assert.ok(echo.every(row => row.path === prefix + 'echo'));
  assert.deepEqual(
    echo.map(row => row.credential),
    ['global', 'global', 'local', 'none']
  );
  assert.equal(rows.filter(row => row.batch === 'cancel-' + name).length, 1);
}
assert.ok(rows.filter(row => row.path.endsWith('/anonymous')).every(row => row.credential === 'none'));
const consoleLog = await read('console.cli.txt');
assert.match(consoleLog, /Errors: 16, Warnings: 0/u);
// Four expected native resource failures per entry; no uncaught application rejection.
assert.equal((consoleLog.match(/Failed to load resource/gu) ?? []).length, 16);
assert.ok(!consoleLog.includes('Uncaught'));
const prepare = JSON.parse(clean(await read('prepare.json')));
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const failed = await read('failed-entry-run.cli.txt');
assert.ok(failed.includes('Resource condition did not settle'));
const failedNetwork = JSON.parse(await read('failed-network.json'));
assert.equal(failedNetwork.requests.filter(row => row.batch === 'p0').length, 0);
const installed = await realpath(path.join(base, 'node_modules/quasar-app-extension-nds-request-api'));
const modules = await realpath(path.join(base, 'node_modules'));
assert.ok(installed.startsWith(modules + path.sep));
assert.ok(installed.includes('@file+vendor+nds-request-api-3.0.0-alpha.7.tgz'));
const installedVersion = JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8')).version;
assert.equal(installedVersion, '3.0.0-alpha.7');
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: prepare.sha256,
  machine: {
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpu: os.cpus()[0]?.model,
    totalMemory: os.totalmem()
  },
  ua: browser.ua,
  installed: { path: clean(installed), version: installedVersion },
  prepare,
  result,
  network,
  observed: {
    actualP0HttpRequests: p0.length,
    heldHttpPeak: network.peakHttp,
    rejectedBeforeSend: 32,
    acceptedCancelled: 128,
    nativeConsoleResourceFailures: 16,
    sdkSourceOrDefaultChanged: false
  },
  failedTrial: {
    cause:
      'Origin fallback was incorrectly assumed to erase declared security; protected calls had no provider. Corrected resource calls use request auth:none. Explicit negative confirms AUTH_PROVIDER_MISSING with no network.',
    network: failedNetwork,
    prepare: JSON.parse(clean(await read('failed-prepare.json')))
  },
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/prepare-entry-runtime-v3.mjs',
        'scripts/serve-entry-runtime-v3.mjs',
        'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs'
      ].map(async file => [
        file,
        createHash('sha256')
          .update(await readFile(path.join(root, file)))
          .digest('hex')
      ])
    )
  ),
  notVerified: [
    'cold separate-loader failure/retry behavior (mixed static/dynamic production warning retained)',
    'HTTP 512 instance aggregate and eight occupied network slots',
    'exact JS heap/GC peak or long-running production capacity',
    'complete P0 streams/shared-work/context/send-pressure calibration',
    'minimum/stable browsers, Windows, SSR-client and real backend auth protocols'
  ]
};
const output = path.join(root, 'docs/verification/dev16-runtime-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\nCONSOLE\n' +
      consoleLog +
      '\n\nPREPARE\n' +
      (await read('prepare-run.txt')) +
      '\n\nEXCLUDED FIRST TRIAL\n' +
      failed
  ) + '\n'
);
console.log(
  JSON.stringify({
    entries: 4,
    http: rows.length,
    p0Requests: p0.length,
    peakHttp: network.peakHttp,
    ssePeak: network.peakSse,
    webSockets: network.upgrades,
    observed: record.observed
  })
);
