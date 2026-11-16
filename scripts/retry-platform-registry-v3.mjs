import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
assert.equal(process.versions.node, '22.22.2');
const base = path.join(root, '.workbuddy/platform-alpha9-ssr-20261116-first-unlocked-install-failed');
const host = path.join(base, 'SSR host with spaces');
const result = {
  date: '2026-11-16',
  scope: 'Original failed unlocked installation recovery: SPA generation/type/build, no SSR or browser acceptance',
  commands: [],
  completed: false
};
try {
  for (const args of [
    ['install', '--no-frozen-lockfile'],
    ['exec', 'quasar', 'ext', 'invoke', 'nds-request-api'],
    ['exec', 'nds-api', 'pull'],
    ['exec', 'nds-api', 'apply'],
    ['typecheck'],
    ['build']
  ]) {
    const r = await command(host, args, path.join(base, 'recovery-logs'));
    result.commands.push({ args, code: r.code, file: r.file });
  }
  const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(installed.startsWith(host + path.sep));
  const pkg = JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '3.0.0-alpha.9');
  result.sha256 = createHash('sha256')
    .update(await readFile(path.join(host, 'vendor/request.tgz')))
    .digest('hex');
  assert.equal(result.sha256, '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b');
  result.completed = true;
} catch (error) {
  result.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await writeFile(path.join(base, 'recovery.json'), JSON.stringify(result, null, 2) + '\n');
}
console.log(JSON.stringify({ completed: true, commands: result.commands.length, sha256: result.sha256 }));
