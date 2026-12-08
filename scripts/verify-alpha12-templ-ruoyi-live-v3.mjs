import {
  loadRuoyiConfig,
  freshRun,
  pnpmRun,
  readLaunchJarSha256,
  resolveRuoyiCandidate
} from './ruoyi-live-config-v3.mjs';
import { startRuoyi } from './ruoyi-live-backend-v3.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { cp, copyFile, symlink, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  createTemplSpaServer,
  loginLiveRuoyi,
  logoutLiveRuoyi,
  readRuoyiEnv
} from './alpha12-templ-ruoyi-helper-v3.mjs';
import { launchProfileChrome } from './cdp-profile-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const runtime = await loadRuoyiConfig();
const candidate = resolveRuoyiCandidate(runtime);
const TEMPL_DIR = runtime.templ;
const SOYBEAN_ENV_DEV = runtime.clientEnv;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

assert.equal(hash(await readFile(candidate.tarballPath)), candidate.sha256);
const archive = await auditClientTarball(candidate.tarballPath, ['src/cli/bin.js', 'src/cli/generator.js']);
assert.equal(archive.sha256, candidate.sha256);
if (candidate.version) assert.equal(archive.version, candidate.version);
const installedPkg = await realpath(path.join(TEMPL_DIR, 'node_modules/quasar-app-extension-nds-request-api'));
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installedPkg, file))), sha);

const base = await freshRun(runtime, 'templ');
assert.equal(
  execFileSync('git', ['-C', TEMPL_DIR, 'status', '--porcelain'], { encoding: 'utf8' }).trim(),
  '',
  'templ must start clean; do not overwrite host edits'
);
const buildRoot = path.join(base, 'templ build with spaces');
await mkdir(buildRoot);
const tracked = execFileSync('git', ['-C', TEMPL_DIR, 'ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
for (const file of tracked) {
  const target = path.resolve(buildRoot, file);
  assert.ok(target.startsWith(buildRoot + path.sep));
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(TEMPL_DIR, file), target);
}
await symlink(
  path.join(TEMPL_DIR, 'node_modules'),
  path.join(buildRoot, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
const spaDirs = {};
for (const ui of ['naive', 'antd']) {
  const r = pnpmRun(['build:' + ui], { cwd: buildRoot, encoding: 'utf8', timeout: 180000 });
  assert.equal(r.status, 0, 'templ build failed for ' + ui + ': ' + String(r.stderr ?? r.stdout ?? ''));
  const target = path.join(base, 'spa-' + ui);
  await cp(path.join(buildRoot, 'dist/spa'), target, { recursive: true });
  spaDirs[ui] = target;
}
assert.equal(
  spawnSync('git', ['-C', TEMPL_DIR, 'status', '--short'], { encoding: 'utf8' }).stdout.trim(),
  '',
  'templ working tree dirtied'
);

const cfg = await readRuoyiEnv(SOYBEAN_ENV_DEV, runtime);
const jarSha256 = await readLaunchJarSha256(runtime);
const backend = await startRuoyi(runtime, base);

const seenTokens = [];
const record = {
  version: '1.0',
  date: runtime.date ?? new Date().toISOString().slice(0, 10),
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  candidateVersion: archive.version,
  archiveSha256: archive.sha256,
  modules: Object.keys(archive.hashes).length,
  jarSha256,
  backendMode: runtime.backendMode,
  backendOwned: backend.owned,
  templHead: execFileSync('git', ['-C', TEMPL_DIR, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  uis: {}
};

async function waitFor(c, sid, expr) {
  for (let i = 0; i < 200; i++) {
    const val = await c.evaluate(sid, expr);
    if (val) return val;
    await new Promise(r => setTimeout(r, 30));
  }
  throw new Error('Timed out waiting for: ' + expr);
}

async function clickMode(c, sid, testId, prevText) {
  await c.evaluate(sid, `document.querySelector('[data-testid="${testId}"]')?.click();`);
  return await waitFor(
    c,
    sid,
    `(() => { const b = document.querySelector('[data-testid="ruoyi-missing"]'); const t = document.querySelector('[data-testid="ruoyi-result"]')?.textContent ?? ''; return b && !b.disabled && t !== ${JSON.stringify(prevText)} ? t : ''; })()`
  );
}

try {
  let apiDocsOk = false;
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(runtime.baseURL + '/v3/api-docs')).ok) {
        apiDocsOk = true;
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  assert.ok(apiDocsOk, 'Timed out waiting for RuoYi backend');

  for (const ui of ['naive', 'antd']) {
    const wireRequests = [];
    const server = createTemplSpaServer(spaDirs[ui], cfg.clientId, wireRequests, runtime.baseURL);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    const profileDir = path.join(base, 'chrome-' + ui);
    await mkdir(profileDir, { recursive: true });
    let chrome;
    try {
      chrome = await launchProfileChrome(profileDir, runtime.browser);
      record.browser = chrome.version.product;
      const c = chrome.client;
      const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId: sid } = await c.send('Target.attachToTarget', { targetId, flatten: true });
      await c.send('Page.enable', {}, sid);
      record.userAgent = await c.evaluate(sid, 'navigator.userAgent');
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/` }, sid);
      const renderedUi = await waitFor(
        c,
        sid,
        `document.querySelector('[data-testid="ruoyi-ui"]')?.textContent?.trim()`
      );
      assert.equal(renderedUi, ui);

      let prev = await c.evaluate(sid, `document.querySelector('[data-testid="ruoyi-result"]')?.textContent ?? ''`);
      const captchaJson = JSON.parse((prev = await clickMode(c, sid, 'ruoyi-captcha', prev)));
      assert.equal(captchaJson.status, 200);
      assert.equal(captchaJson.code, 200);

      await c.evaluate(sid, `sessionStorage.removeItem('nds-access-token');`);
      const beforeMissing = wireRequests.length;
      const missingJson = JSON.parse((prev = await clickMode(c, sid, 'ruoyi-missing', prev)));
      assert.equal(missingJson.errorCode, 'AUTH_CREDENTIAL_MISSING');
      assert.equal(wireRequests.length, beforeMissing);

      const rawJson = JSON.parse((prev = await clickMode(c, sid, 'ruoyi-raw', prev)));
      assert.equal(rawJson.status, 200);
      assert.equal(rawJson.code, 401);

      const policyJson = JSON.parse((prev = await clickMode(c, sid, 'ruoyi-policy', prev)));
      assert.equal(policyJson.errorCode, 'AUTH_REJECTED');

      const liveJwt = await loginLiveRuoyi(cfg);
      seenTokens.push(liveJwt);
      await c.evaluate(sid, `sessionStorage.setItem('nds-access-token', ${JSON.stringify(liveJwt)});`);
      const validOut = await clickMode(c, sid, 'ruoyi-missing', prev);
      prev = validOut;
      assert.ok(
        !validOut.includes(liveJwt) && !validOut.includes('errorCode'),
        'Valid-token call unexpectedly failed: ' + validOut
      );
      const validWire = wireRequests.at(-1);
      assert.equal(validWire.hasAuthorization, true);
      assert.equal(validWire.status, 200);
      assert.equal(validWire.businessCode, 200);
      assert.equal(validWire.userName, 'admin');

      await logoutLiveRuoyi(liveJwt, cfg.clientId, runtime.baseURL);
      const revokedJson = JSON.parse(await clickMode(c, sid, 'ruoyi-missing', prev));
      assert.equal(revokedJson.errorCode, 'AUTH_REJECTED');
      const revokedWire = wireRequests.at(-1);
      assert.equal(revokedWire.businessCode, 401);

      record.uis[ui] = {
        ui: renderedUi,
        captchaJson,
        missingJson,
        rawJson,
        policyJson,
        validWire,
        revokedJson,
        revokedWire,
        wireRequests
      };
    } finally {
      await chrome?.stop();
      server.closeAllConnections();
      if (server.listening) await new Promise(r => server.close(r));
    }
  }
  record.completed = true;
  const serialized = JSON.stringify(record, null, 2) + '\n';
  for (const tok of seenTokens) assert.ok(!serialized.includes(tok), 'JWT leaked into result.json!');
  assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./u.test(serialized), 'JWT pattern detected in result.json!');
  await writeFile(path.join(base, 'result.json'), serialized);
  await writeFile(
    path.join(base, 'summary.txt'),
    [
      `date=${record.date} node=${record.node} archiveSha256=${record.archiveSha256}`,
      `browser=${record.browser} backendMode=${runtime.backendMode} jarSha256=${jarSha256 ?? 'unverified-external'} naiveWire=${record.uis.naive.wireRequests.length} antdWire=${record.uis.antd.wireRequests.length}`,
      `naiveValid=${record.uis.naive.validWire.userName}:${record.uis.naive.validWire.businessCode}->${record.uis.naive.revokedJson.errorCode}`,
      `antdValid=${record.uis.antd.validWire.userName}:${record.uis.antd.validWire.businessCode}->${record.uis.antd.revokedJson.errorCode}`
    ].join('\n') + '\n'
  );
  console.log(
    JSON.stringify({ browser: record.browser, naive: record.uis.naive.validWire, antd: record.uis.antd.validWire })
  );
} finally {
  await backend.stop();
}
