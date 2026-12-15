import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openRl30Browser } from '../../scripts/verification/host/templ-rl30-native-v3.mjs';

test('a missing RL30 executable rejects once and leaves the runner available for the next UI', async () => {
  const missing = path.join(os.tmpdir(), 'rl30-missing-' + randomUUID(), 'browser.exe');
  for (let ui = 0; ui < 2; ui++) await assert.rejects(openRl30Browser(missing, []), { code: 'ENOENT' });
});

test('an RL30 launcher can close its own running process twice', { timeout: 15000 }, async () => {
  const stop = await openRl30Browser(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);
  await stop();
  await stop();
});
