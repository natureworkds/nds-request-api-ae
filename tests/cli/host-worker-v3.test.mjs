import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runHostWorker } from '../../ae/src/cli/analysis/host/host-impact.js';
const entry = new URL('../fixtures/cli/workflow/host-worker-failure-v3.mjs', import.meta.url);

test('worker error/exit/malformed result are advisory failures without private message leakage', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds host worker '));
  try {
    for (const [config, expected] of [
      ['error', 'HOST_CHECK_FAILED'],
      ['exit', 'HOST_CHECK_EXITED'],
      ['invalid', 'HOST_CHECK_RESULT_INVALID'],
      ['secret', 'HOST_CHECK_RESULT_INVALID']
    ]) {
      const result = await runHostWorker(
        { root, mirror: path.join(root, 'mirror'), config, before: {}, after: {} },
        2000,
        entry
      );
      assert.equal(result.status, 'unavailable');
      assert.match(result.issues[0].message, new RegExp(expected, 'u'));
      assert.equal(JSON.stringify(result).includes('private-worker-error'), false);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('worker deadline stops physical work before returning and never accepts a late result', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds host deadline '));
  try {
    // This fixture stays silent and schedules a later mutation. No production CLI flag exists.
    const silent = new URL('../fixtures/cli/workflow/host-worker-silent-v3.mjs', import.meta.url);
    const result = await runHostWorker(
      { root, mirror: path.join(root, 'mirror'), config: 'hang', before: {}, after: {} },
      1000,
      silent
    );
    assert.equal(result.status, 'unavailable');
    assert.match(result.issues[0].message, /HOST_CHECK_TIMEOUT/u);
    await access(path.join(root, 'started-worker'));
    await new Promise(resolve => setTimeout(resolve, 1200));
    await assert.rejects(access(path.join(root, 'late-worker-write')), { code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
