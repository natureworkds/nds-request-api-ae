import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';
import { cp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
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
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const RUOYI_JAR = '/Users/bobliuhuan/coding/ruoyi-migrate-study/RuoYi-Vue-Plus/ruoyi-admin/target/ruoyi-admin.jar';
const JAVA_BIN = '/Users/bobliuhuan/.sdkman/candidates/java/21.0.10-tem/bin/java';
const TEMPL_DIR = path.resolve('../nds-web-templ');
const SOYBEAN_ENV_DEV = '/Users/bobliuhuan/coding/ruoyi-migrate-study/ruoyi-plus-soybean/.env.dev';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const tarballPath = path.join(TEMPL_DIR, 'vendor/nds-request-api-3.0.0-alpha.12.tgz');
const archive = await auditClientTarball(tarballPath, ['src/cli/bin.js', 'src/cli/generator.js']);
assert.equal(archive.sha256, ALPHA12_SHA);
const installedPkg = await realpath(path.join(TEMPL_DIR, 'node_modules/quasar-app-extension-nds-request-api'));
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installedPkg, file))), sha);

const base = path.resolve('.workbuddy/alpha12-templ-ruoyi-live-20261201');
await rm(base, { recursive: true, force: true });
await mkdir(base, { recursive: true });
const spaDirs = {};
for (const ui of ['naive', 'antd']) {
  const r = spawnSync('pnpm', ['build:' + ui], { cwd: TEMPL_DIR, encoding: 'utf8', timeout: 180000 });
  assert.equal(r.status, 0, 'templ build failed for ' + ui + ': ' + String(r.stderr ?? r.stdout ?? ''));
  const target = path.join(base, 'spa-' + ui);
  await cp(path.join(TEMPL_DIR, 'dist/spa'), target, { recursive: true });
  spaDirs[ui] = target;
}
assert.equal(
  spawnSync('git', ['-C', TEMPL_DIR, 'status', '--short'], { encoding: 'utf8' }).stdout.trim(),
  '',
  'templ working tree dirtied'
);

const cfg = await readRuoyiEnv(SOYBEAN_ENV_DEV);
const jarSha256 = hash(await readFile(RUOYI_JAR));
const backendFd = openSync(path.join(base, 'ruoyi-backend.log'), 'w');
const backend = spawn(JAVA_BIN, ['-jar', RUOYI_JAR, '--spring.profiles.active=dev', '--captcha.enable=false'], {
  cwd: path.dirname(RUOYI_JAR),
  stdio: ['ignore', backendFd, backendFd]
});

const seenTokens = [];
const record = {
  version: '1.0',
  date: '2026-12-01',
  node: process.version,
  archiveSha256: ALPHA12_SHA,
  modules: Object.keys(archive.hashes).length,
  jarSha256,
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
    if (backend.exitCode !== null) throw new Error('RuoYi backend exited early with code ' + backend.exitCode);
    try {
      if ((await fetch('http://127.0.0.1:8080/v3/api-docs')).ok) {
        apiDocsOk = true;
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  assert.ok(apiDocsOk, 'Timed out waiting for RuoYi backend');

  for (const ui of ['naive', 'antd']) {
    const wireRequests = [];
    const server = createTemplSpaServer(spaDirs[ui], cfg.clientId, wireRequests);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    const profileDir = path.join(base, 'chrome-' + ui);
    await mkdir(profileDir, { recursive: true });
    let chrome;
    try {
      chrome = await launchProfileChrome(profileDir);
      record.browser = chrome.version.product;
      const c = chrome.client;
      const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId: sid } = await c.send('Target.attachToTarget', { targetId, flatten: true });
      await c.send('Page.enable', {}, sid);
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

      await logoutLiveRuoyi(liveJwt, cfg.clientId);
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
      `browser=${record.browser} jarSha256=${jarSha256} naiveWire=${record.uis.naive.wireRequests.length} antdWire=${record.uis.antd.wireRequests.length}`,
      `naiveValid=${record.uis.naive.validWire.userName}:${record.uis.naive.validWire.businessCode}->${record.uis.naive.revokedJson.errorCode}`,
      `antdValid=${record.uis.antd.validWire.userName}:${record.uis.antd.validWire.businessCode}->${record.uis.antd.revokedJson.errorCode}`
    ].join('\n') + '\n'
  );
  console.log(
    JSON.stringify({ browser: record.browser, naive: record.uis.naive.validWire, antd: record.uis.antd.validWire })
  );
} finally {
  if (backend.exitCode === null) {
    backend.kill('SIGTERM');
    await Promise.race([once(backend, 'close'), new Promise(r => setTimeout(r, 10000))]);
    if (backend.exitCode === null) backend.kill('SIGKILL');
  }
  closeSync(backendFd);
}
