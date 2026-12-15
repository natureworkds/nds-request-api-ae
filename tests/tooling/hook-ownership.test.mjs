import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isOwnedHook } from '../../scripts/governance/hook-ownership.mjs';

test('recognize exact installed simple-git-hooks output without overriding custom hooks', async () => {
  const source = await readFile(
    new URL('../../node_modules/simple-git-hooks/simple-git-hooks.js', import.meta.url),
    'utf8'
  );
  const prepend = source.match(/const PREPEND_SCRIPT\s*=\s*`([\s\S]*?)`/)?.[1];
  assert.ok(prepend);
  const command = 'node scripts/verify-commit-msg.mjs "$1"';
  assert.equal(isOwnedHook(prepend + command, command, prepend), true);
  assert.equal(isOwnedHook((prepend + command + '\n').replace(/\n/g, '\r\n'), command, prepend), true);
  assert.equal(isOwnedHook(prepend + command + '\necho custom', command, prepend), false);
  assert.equal(isOwnedHook('# simple-git-hooks\necho custom', command, prepend), false);
  assert.equal(isOwnedHook(prepend + 'echo custom', command, prepend), false);
  assert.equal(isOwnedHook(prepend + command, command, undefined), false);
  assert.equal(isOwnedHook('', command, prepend), true);
});
