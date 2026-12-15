import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
export async function platformProfile() {
  const root = path.resolve(import.meta.dirname, '../../..');
  const i = process.argv.indexOf('--platform-profile');
  const profile =
    i < 0
      ? {
          version: '3.0.0-alpha.8',
          sha256: '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499',
          output: '.workbuddy/platform-alpha8-20261116'
        }
      : JSON.parse((await readFile(path.resolve(process.argv[i + 1]), 'utf8')).replace(/^\uFEFF/u, ''));
  assert.match(profile.version, /^3\.0\.0-(alpha\.\d+|rc\.\d+)$/u);
  assert.match(profile.sha256, /^[a-f0-9]{64}$/u);
  assert.match(profile.output, /^\.workbuddy\/[a-z0-9-]+$/u);
  if (profile.date) assert.match(profile.date, /^\d{4}-\d{2}-\d{2}$/u);
  for (const field of ['artifact', 'installLock', 'installLockSource'])
    if (profile[field])
      assert.ok(
        !path.isAbsolute(profile[field]) && !profile[field].split('/').includes('..'),
        'Use workspace-relative platform inputs'
      );
  return { profile, base: path.join(root, profile.output) };
}
