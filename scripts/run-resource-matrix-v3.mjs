import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import path from 'node:path';
import { candidate as alpha10, alpha11, hash as sha } from './resource-matrix-candidate-v3.mjs';
import { analyzeFailureHeap } from './analyze-rl44-heap-v3.mjs';
import { verifyPreparedProfile } from './candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [stage, directory, hostArg, ...selection] = process.argv.slice(2);
assert.ok(['prepare', 'capture'].includes(stage));
assert.match(directory, /^\.workbuddy\/dev16-alpha(?:10|11)-matrix-[a-z0-9-]+$/u);
const candidate = directory.startsWith('.workbuddy/dev16-alpha11-') ? alpha11 : alpha10;
const host = path.resolve(hostArg);
assert.equal(sha(readFileSync(path.join(host, candidate.tarball))), candidate.sha256);
const groups = [
  'rl04',
  'rl11',
  'mixed-stream',
  'rl19',
  'ws-next',
  'rl35',
  'rl29',
  'rl26',
  'rl27',
  'rl22-23-34',
  'rl24-25',
  'rl06-08',
  'rl05-07',
  'admission-idle',
  'rl28',
  'rl36',
  'rl37',
  'rl42',
  'rl44',
  'parser-storage'
];
const additionalProfiles = {
  rl09: 'entry-alpha10-rl09-profile-v3.json',
  rl10: 'entry-alpha10-rl10-profile-v3.json',
  total: 'entry-alpha9-total-profile-v3.json',
  'stream-budget': 'entry-alpha10-stream-budget-profile-v3.json'
};
if (candidate === alpha11) groups.push(...Object.keys(additionalProfiles));
const targets = selection.length ? selection : groups;
assert.ok(targets.every(g => groups.includes(g)) && new Set(targets).size === targets.length);
const json = file => JSON.parse(readFileSync(file));
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const keys = [
  'controlPort',
  'sources',
  'fixtures',
  'streamPressure',
  'boundedHistory',
  'queueCases',
  'retryState',
  'checkpoint',
  'sendMeter',
  'failureHeap',
  'controlCases',
  'closeAudit'
];
const env = { ...process.env };
if (stage === 'prepare' && env.GIT_CONFIG_COUNT) {
  for (let i = 0; i < Number(env.GIT_CONFIG_COUNT); i++) {
    assert.match(
      env['GIT_CONFIG_KEY_' + i],
      /^(credential|http)\.https:\/\/chatgpt(?:-staging)?\.com\/backend-api\/codex\/sites\/git\/\.(helper|useHttpPath|proactiveAuth|followRedirects)$/u
    );
  }
  for (const k of Object.keys(env)) if (/^GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+)$/u.test(k)) delete env[k];
}
mkdirSync(directory, { recursive: true });
for (const group of targets) {
  const output = path.join(directory, group),
    file = path.join(output, 'profile.json');
  if (stage === 'prepare') {
    mkdirSync(output);
    const source = json(
      ['admission-idle', 'rl28', 'rl36', 'rl37', 'rl42', 'rl44', 'parser-storage'].includes(group)
        ? 'tests/fixtures/entry-matrix-' + group + '-v3.json'
        : 'tests/fixtures/' + (additionalProfiles[group] ?? 'entry-alpha9-' + group + '-profile-v3.json')
    );
    const config = Object.fromEntries(keys.filter(k => Object.hasOwn(source, k)).map(k => [k, source[k]]));
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
    save(file, { ...config, candidate, date, output, reportResultOnly: true });
  }
  const cmd =
    stage === 'prepare'
      ? ['scripts/prepare-entry-runtime-v3.mjs', host, file]
      : ['scripts/run-entry-parity-v3.mjs', file];
  const fd = openSync(path.join(output, stage + '.log'), 'wx');
  try {
    execFileSync(process.execPath, cmd, { env, stdio: ['ignore', fd, fd], timeout: 220000 });
    if (stage === 'capture') {
      const { capture, prep } = await verifyPreparedProfile(process.cwd(), file, candidate);
      assert.deepEqual(capture.exceptions, []);
      const net = json(path.join(output, 'network.json'));
      assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
      const raw = {};
      for (const name of [
        'profile.json',
        'prepare.json',
        'capture.json',
        'network.json',
        'prepare.log',
        'capture.log',
        'server.stderr.txt'
      ]) {
        raw[name] = sha(readFileSync(path.join(output, name)));
      }
      save(path.join(output, 'checked.json'), {
        candidate,
        group,
        raw,
        browser: capture.browser.product,
        generated: prep.generated,
        fixtures: prep.fixtures,
        clientModules: Object.keys(prep.candidate.criticalHashes).length,
        result: capture.result,
        requests: net.requests.length,
        upgrades: net.upgrades,
        active: [net.activeHttp, net.activeSse, net.activeWs]
      });
      if (group === 'rl44') save(path.join(output, 'heap-analysis.json'), await analyzeFailureHeap(output, capture));
      if (group === 'parser-storage') {
        for (const sample of capture.result.shared) {
          assert.equal(sample.peak, sample.requiredPeak, 'RL33 shared backing peak (bytes); capture preserved');
          assert.deepEqual(sample.charges, [64, 0], 'RL33 needs overlapping views held until the last release');
        }
      }
    }
    console.log(stage, group, 'passed');
  } catch (error) {
    console.error(stage, group, 'failed', error.message);
    process.exitCode = 1;
  } finally {
    closeSync(fd);
  }
}
