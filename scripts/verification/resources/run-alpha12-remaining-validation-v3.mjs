import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync, writeFileSync } from 'node:fs';
import { localGitEnvironment } from '../../distribution/local-git-environment.mjs';

assert.equal(process.version, 'v22.22.2');
const base = '.workbuddy/alpha12-remaining-20261127';
mkdirSync(base);
const record = {
  version: '1.0',
  date: '2026-11-27',
  node: process.version,
  processOnly: true,
  groups: [],
  analysis: [],
  benchmark: [],
  startedAt: new Date().toISOString()
};
const save = () => writeFileSync(base + '/execution.json', JSON.stringify(record, null, 2) + '\n');
const env = localGitEnvironment().env;
function run(collection, kind, phase, args, file = base + '/' + kind + '-' + phase + '.log') {
  const item = { kind, phase, args, file, startedAt: new Date().toISOString() };
  record[collection].push(item);
  save();
  const fd = openSync(file, 'wx');
  try {
    execFileSync(process.execPath, args, { env, stdio: ['ignore', fd, fd], timeout: 1500000 });
    item.exitCode = 0;
  } catch (error) {
    item.exitCode = error.status ?? -1;
    item.failure = String(error);
    throw error;
  } finally {
    closeSync(fd);
    item.finishedAt = new Date().toISOString();
    save();
  }
  console.log(kind, phase, 'passed');
}
const host = '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces';
try {
  for (const kind of ['network', 'long']) {
    const profile = 'tests/fixtures/resources/profiles/entry-alpha12-' + kind + '-profile-v3.json';
    run('groups', kind, 'prepare', ['scripts/prepare-entry-runtime-v3.mjs', host, profile]);
    run('groups', kind, 'types', ['scripts/verification/heap/verify-retention-types-v3.mjs', '--profile', profile]);
  }
  for (const kind of ['network', 'long']) {
    const profile = 'tests/fixtures/resources/profiles/entry-alpha12-' + kind + '-profile-v3.json';
    run('groups', kind, 'capture', ['scripts/verification/heap/run-long-profile-v3.mjs', profile]);
    run('analysis', kind, 'analyze', ['scripts/verification/heap/analyze-extended-profile-v3.mjs', profile]);
  }
  const profile = 'tests/fixtures/host/profile-entry-alpha12-full-v3.json';
  const perfHost = '.workbuddy/dev16-alpha12-entry-host-20261127';
  run(
    'benchmark',
    'entry',
    'prepare',
    ['scripts/verification/resources/prepare-alpha8-entry-v3.mjs', '../nds-web-templ', profile],
    '.workbuddy/alpha12-entry-prepare-20261127.log'
  );
  run(
    'benchmark',
    'entry',
    'build',
    ['scripts/verification/resources/profile-entry-v3.mjs', perfHost, profile],
    '.workbuddy/alpha12-entry-build-20261127.log'
  );
  run(
    'benchmark',
    'entry',
    'browser',
    ['scripts/verification/browser/run-entry-browser-v3.mjs', profile],
    '.workbuddy/alpha12-entry-browser-20261127.log'
  );
  run('benchmark', 'entry', 'collect', ['scripts/verification/records/resources/record-entry-full-v3.mjs', profile, perfHost]);
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  record.finishedAt = new Date().toISOString();
  save();
}

// Pin the execution log only after its final write; never mutate it after collection.
execFileSync(
  process.execPath,
  [
    'scripts/verification/records/heap/record-current-long-comparison-v3.mjs',
    'tests/fixtures/resources/profiles/entry-alpha12-network-profile-v3.json',
    'tests/fixtures/resources/profiles/entry-alpha12-long-profile-v3.json',
    base + '/execution.json'
  ],
  { env, stdio: 'inherit' }
);
execFileSync(process.execPath, ['scripts/verification/records/resources/record-alpha12-validation-summary-v3.mjs'], { env, stdio: 'inherit' });
