import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, lstat, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
const file = path.join(root, '.workbuddy/install-v3/session.json');
const state = JSON.parse(await readFile(file, 'utf8'));
if (state.phase === 'serving') {
  process.kill(state.server.pid, 'SIGTERM');
  for (let i = 0; i < 100; i++) {
    const current = JSON.parse(await readFile(file, 'utf8'));
    if (current.phase === 'stopped') break;
    await new Promise(r => setTimeout(r, 100));
  }
  assert.equal(JSON.parse(await readFile(file, 'utf8')).phase, 'stopped');
}
async function hashes(host) {
  const result = {};
  async function visit(relative) {
    const f = path.join(host, relative);
    let stat;
    try {
      stat = await lstat(f);
    } catch (e) {
      if (e.code === 'ENOENT') return;
      throw e;
    }
    if (stat.isDirectory()) {
      for (const name of (await readdir(f)).sort()) await visit(relative + '/' + name);
    } else
      result[relative] = createHash('sha256')
        .update(await readFile(f))
        .digest('hex');
  }
  for (const entry of [
    'src',
    '.nds-api/baseline',
    '.nds-api/reports',
    'nds-api.config.json',
    '.gitattributes',
    'public/user-kept.txt',
    'quasar.config.ts',
    'quasar.config.js'
  ])
    await visit(entry);
  return result;
}
for (const host of state.hosts) {
  const before = await hashes(host.root);
  await command(host.root, ['exec', 'quasar', 'ext', 'uninvoke', 'nds-request-api'], host.logs);
  assert.deepEqual(await hashes(host.root), before);
  await access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json'));
  await command(host.root, ['build'], host.logs);
  host.checks.uninvokePreserves = true;
  // Explicit fixture consumer migration; the extension must not rewrite these.
  await writeFile(
    path.join(host.root, 'src/pages/Home.vue'),
    '<template><main>Host after explicit consumer migration</main></template>\n'
  );
  const conf = path.join(host.root, 'quasar.config.' + (host.ts ? 'ts' : 'js'));
  const text = await readFile(conf, 'utf8');
  await writeFile(conf, text.replace(/boot:\s*\[[^\]]*\]/u, 'boot:[]'));
  const kept = await hashes(host.root);
  await command(host.root, ['exec', 'quasar', 'ext', 'remove', 'nds-request-api'], host.logs);
  assert.deepEqual(await hashes(host.root), kept);
  await assert.rejects(access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json')));
  for (const pkg of ['quasar', 'vue', '@quasar/app-vite'])
    await access(path.join(host.root, 'node_modules', pkg, 'package.json'));
  await command(host.root, ['build'], host.logs);
  host.checks.removePreserves = true;
  host.checks.postRemoveBuild = true;
  host.protectedHashes = kept;
}
state.phase = 'finished';
await writeFile(file, JSON.stringify(state, null, 2) + '\n');
console.log(
  JSON.stringify({
    version: state.version,
    sha256: state.artifact.sha256,
    checks: state.hosts.map(h => ({ ts: h.ts, ...h.checks })),
    scope: 'No post-remove typecheck: retained host config/generated files still import the removed package.'
  })
);
