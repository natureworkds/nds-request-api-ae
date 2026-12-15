import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchProfileChrome, pause } from '../../cdp-profile-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-http-defaults-profile-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const server = spawn(process.execPath, ['scripts/verification/resources/serve-http-defaults-v3.mjs', base], {
  stdio: ['ignore', 'pipe', 'pipe']
});
const closed = new Promise(resolve => server.once('close', resolve));
let stderr = '',
  chrome;
server.stderr.on('data', chunk => {
  stderr += chunk;
});
const record = { date: profile.date ?? '2026-11-16', completed: false };
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => {
      if (code) reject(new Error(stderr));
    });
  });
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  const c = chrome.client;
  // This ephemeral test browser alone accepts the local throwaway certificate.
  await c.send('Security.setIgnoreCertificateErrors', { ignore: true });
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  await c.send('Runtime.enable', {}, s);
  await c.send('Page.enable', {}, s);
  await c.send('HeapProfiler.enable', {}, s);
  await c.send('Page.navigate', { url: 'https://127.0.0.1:9562' }, s);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(s, 'document.getElementById("status")?.textContent === "ready"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready);
  record.before = await c.clearAndMeasure(s);
  record.result = await c.evaluate(s, 'window.runChecks()');
  record.after = await c.clearAndMeasure(s);
  assert.equal(record.result.cycles.length, 3);
  await c.send('Target.closeTarget', { targetId });
  record.completed = true;
} finally {
  await chrome?.stop();
  server.kill('SIGTERM');
  await closed;
  record.stopped = true;
  await writeFile(path.join(base, 'capture.json'), JSON.stringify(record, null, 2) + '\n');
  await writeFile(path.join(base, 'server.stderr.txt'), stderr);
}
const network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
assert.equal(network.active, 0);
assert.equal(network.peak, 8);
assert.equal(network.requests.length, 27);
assert.ok(network.requests.every(row => row.httpVersion === '2.0'));
console.log(
  JSON.stringify({ completed: record.completed, cycles: 3, peak: network.peak, http: network.requests.length })
);
