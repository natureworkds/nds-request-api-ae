import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:http';
import {
  loadRuoyiConfig,
  freshRun,
  aeRoot,
  readLaunchJarSha256,
  resolveRuoyiCandidate
} from '../../scripts/ruoyi-live-config-v3.mjs';
import { startRuoyi } from '../../scripts/ruoyi-live-backend-v3.mjs';
import { launchProfileChrome } from '../../scripts/cdp-profile-v3.mjs';

test('private profile resolves relative paths with spaces and rejects remote/credential URLs and tracked output', async () => {
  const base = path.join(aeRoot, '.workbuddy');
  await mkdir(base, { recursive: true });
  const root = await mkdtemp(path.join(base, 'ruoyi unit with spaces '));
  try {
    for (const name of ['app.jar', 'local.properties', 'client.env']) await writeFile(path.join(root, name), 'unit');
    await writeFile(path.join(root, 'browser.exe'), 'unit', { mode: 0o700 });
    const input = {
      version: 1,
      backendMode: 'spawn',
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
    assert.equal(config.springConfig, path.join(root, 'local.properties'));
    assert.ok(config.java);
    assert.equal(await readLaunchJarSha256(config), createHash('sha256').update('unit').digest('hex'));
    assert.equal(config.installedHost, root);
    await freshRun(config, 'api');
    await assert.rejects(freshRun(config, 'api'), { code: 'EEXIST' });
    for (const extra of [
      { baseURL: 'http://example.com' },
      { baseURL: 'http://u:p@127.0.0.1:8080' },
      { baseURL: 'http://127.0.0.1:8080?token=synthetic' },
      { baseURL: 'http://127.0.0.1:8080#fragment' },
      { backendMode: 'spawn', baseURL: 'http://127.0.0.1' },
      { jar: undefined },
      { springConfig: 'absent.properties' },
      { browser: 'absent.exe' },
      { browser: '.' },
      { output: 'docs/private' },
      { backendMode: 'unknown' },
      { login: null }
    ]) {
      await writeFile(file, JSON.stringify({ ...input, ...extra }));
      await assert.rejects(loadRuoyiConfig(file));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('external profiles use only client inputs, including legacy profiles with obsolete JVM paths', async () => {
  const root = await mkdtemp(path.join(aeRoot, '.workbuddy', 'ruoyi external '));
  const file = path.join(root, 'validation.local.json');
  try {
    await writeFile(path.join(root, 'client.env'), 'unit');
    const profile = {
      version: 1,
      backendMode: 'external',
      baseURL: 'http://127.0.0.1:18080',
      clientEnv: 'client.env',
      templ: '.',
      browser: process.execPath,
      output: path.join(root, 'results'),
      login: { tenantId: 'unit', username: 'unit', password: 'synthetic-unit-value' }
    };
    await writeFile(path.join(root, 'unrelated.jar'), 'unrelated local artifact');
    for (const jar of [undefined, 'missing.jar', 'unrelated.jar']) {
      const legacy = jar ? { jar, springConfig: 'missing.properties', java: 'invalid-java' } : {};
      await writeFile(file, JSON.stringify({ ...profile, ...legacy }));
      const config = await loadRuoyiConfig(file);
      assert.equal(config.clientEnv, path.join(root, 'client.env'));
      for (const field of ['jar', 'springConfig', 'java']) assert.equal(Object.hasOwn(config, field), false);
      assert.equal(await readLaunchJarSha256(config), null);
    }
    await writeFile(file, JSON.stringify({ ...profile, clientEnv: 'absent.env' }));
    await assert.rejects(loadRuoyiConfig(file), { code: 'ENOENT' });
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

test('candidate resolution defaults to alpha.12 and supports --candidate or explicit --artifact/--sha256', async () => {
  const root = await mkdtemp(path.join(aeRoot, '.workbuddy', 'ruoyi candidate '));
  const sha13 = '5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea';
  const rcSha = 'a'.repeat(64);
  try {
    const def = resolveRuoyiCandidate({ templ: root }, []);
    assert.equal(def.version, '3.0.0-alpha.12');
    assert.equal(def.tarballPath, path.join(root, 'vendor', 'nds-request-api-3.0.0-alpha.12.tgz'));

    const cli13 = resolveRuoyiCandidate({ templ: root, artifact: path.join(root, 'old.tgz'), sha256: rcSha }, [
      '--candidate',
      'alpha.13'
    ]);
    assert.equal(cli13.version, '3.0.0-alpha.13');
    assert.equal(cli13.sha256, sha13);
    assert.equal(cli13.tarballPath, path.join(root, 'vendor', 'nds-request-api-3.0.0-alpha.13.tgz'));

    const rc = resolveRuoyiCandidate({ templ: root }, ['--artifact', path.join(root, 'rc.tgz'), '--sha256', rcSha]);
    assert.equal(rc.version, null);
    assert.equal(rc.tarballPath, path.join(root, 'rc.tgz'));
    assert.equal(rc.sha256, rcSha);

    await writeFile(path.join(root, 'client.env'), 'unit');
    const cfgFile = path.join(root, 'profile.json');
    await writeFile(
      cfgFile,
      JSON.stringify({
        version: 1,
        backendMode: 'external',
        baseURL: 'http://127.0.0.1:18080',
        clientEnv: 'client.env',
        templ: '.',
        browser: process.execPath,
        output: path.join(root, 'results'),
        candidate: 'alpha.13',
        login: { tenantId: 'unit', username: 'unit', password: 'synthetic-unit-value' }
      })
    );
    const loaded = await loadRuoyiConfig(cfgFile);
    assert.equal(resolveRuoyiCandidate(loaded, []).sha256, sha13);

    await writeFile(
      cfgFile,
      JSON.stringify({
        version: 1,
        backendMode: 'external',
        baseURL: 'http://127.0.0.1:18080',
        clientEnv: 'client.env',
        templ: '.',
        browser: process.execPath,
        output: path.join(root, 'results'),
        artifact: 'vendor/custom.tgz',
        sha256: rcSha,
        login: { tenantId: 'unit', username: 'unit', password: 'synthetic-unit-value' }
      })
    );
    const loadedArtifact = await loadRuoyiConfig(cfgFile);
    assert.equal(resolveRuoyiCandidate(loadedArtifact, []).tarballPath, path.join(root, 'vendor', 'custom.tgz'));
    assert.equal(resolveRuoyiCandidate(loadedArtifact, []).sha256, rcSha);

    assert.throws(() =>
      resolveRuoyiCandidate({ templ: root }, ['--candidate', 'alpha.13', '--artifact', 'x.tgz', '--sha256', rcSha])
    );
    assert.throws(() =>
      resolveRuoyiCandidate({ templ: root, artifact: 'old.tgz', sha256: rcSha }, ['--artifact', 'new.tgz'])
    );
    assert.throws(() => resolveRuoyiCandidate({ templ: root }, ['--artifact', 'x.tgz', '--sha256', 'bad']));
    assert.throws(() => resolveRuoyiCandidate({ templ: root }, ['--candidate', 'alpha.99']));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
