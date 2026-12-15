import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('Safari收集拒绝跨目录写入和与实际研究不一致的证据文件名', () => {
  for (const [base, stem] of [
    ['.workbuddy/../../external', 'docs/verification/dev16-alpha13-safari-modules-20261205'],
    ['.workbuddy/alpha13-safari-modules-20261205', '../external'],
    ['.workbuddy/alpha13-safari-modules-20261205', 'docs/verification/dev16-alpha13-safari-terminal-20261205']
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/verification/records/browser/record-safari-isolation-v3.mjs', base, '.workbuddy/dev16-alpha13-rl30-joint-20261204', stem],
      { encoding: 'utf8' }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid Safari evidence directory|Evidence filename must match/u);
  }
});
