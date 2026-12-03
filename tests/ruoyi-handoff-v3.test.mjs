import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:http';
import { loadRuoyiConfig, freshRun, aeRoot } from '../scripts/ruoyi-live-config-v3.mjs';
import { startRuoyi } from '../scripts/ruoyi-live-backend-v3.mjs';
import { launchProfileChrome } from '../scripts/cdp-profile-v3.mjs';

test('private profile resolves relative paths with spaces and rejects remote/credential URLs and tracked output', async () => {
  const base = path.join(aeRoot, '.workbuddy');
  await mkdir(base, { recursive: true });
  const root = await mkdtemp(path.join(base, 'ruoyi unit with spaces '));
  try {
    for (const name of ['app.jar', 'local.properties', 'client.env', 'browser.exe'])
      await writeFile(path.join(root, name), 'unit');
    const input = {
      version: 1,
      backendMode: 'external',
      baseURL: 'http://127.0.0.1:18080',
      jar: 'app.jar',
      springConfig: 'local.properties',
      clientEnv: 'client.env',
      templ: '.',
      browser: 'browser.exe',
      output: path.join(root, 'results'),
      login: { tenantId: 'unit', username: 'unit', password: 'synthetic-unit-value' }
    };
    const file = path.join(root, 'profile.json');
    await writeFile(file, '\uFEFF' + JSON.stringify(input)); // Windows PowerShell 5 UTF-8 BOM.
    const config = await loadRuoyiConfig(file);
    assert.equal(config.jar, path.join(root, 'app.jar'));
    assert.equal(config.installedHost, root);
    assert.equal(config.candidate.version, '3.0.0-alpha.12');
    await freshRun(config, 'api');
    await assert.rejects(freshRun(config, 'api'), { code: 'EEXIST' });
    for (const extra of [
      { baseURL: 'http://example.com' },
      { baseURL: 'http://u:p@127.0.0.1:8080' },
      { baseURL: 'http://127.0.0.1:8080?token=synthetic' },
      { baseURL: 'http://127.0.0.1:8080#fragment' },
      { backendMode: 'spawn', baseURL: 'http://127.0.0.1' },
      { output: 'docs/private' },
      { backendMode: 'unknown' },
      { login: null },
      { candidate: { version: '../escape', sha256: '0'.repeat(64) } },
      { candidate: { version: '3.0.0-alpha.13', sha256: 'invalid' } }
    ]) {
      await writeFile(file, JSON.stringify({ ...input, ...extra }));
      await assert.rejects(loadRuoyiConfig(file));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('external backend readiness does not claim ownership or terminate its service', async () => {
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ openapi: '3.0.3', paths: {} }));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  try {
    const backend = await startRuoyi({ backendMode: 'external', baseURL }, aeRoot);
    assert.equal(backend.owned, false);
    await backend.stop();
    await backend.stop();
    assert.equal((await fetch(baseURL + '/v3/api-docs')).status, 200);
    await assert.rejects(startRuoyi({ backendMode: 'spawn', baseURL, java: 'must-not-spawn' }, aeRoot), {
      code: 'EADDRINUSE'
    });
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('missing browser executable rejects normally and cleans up its launcher', async () => {
  const root = await mkdtemp(path.join(aeRoot, '.workbuddy', 'ruoyi missing browser '));
  try {
    await assert.rejects(launchProfileChrome(root, path.join(root, 'not-present.exe')), /could not start/u);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
