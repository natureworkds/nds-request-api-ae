import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchProfileChrome } from './cdp-profile-v3.mjs';

// Native browser reports only to this run's loopback server.
export function nativeIframeReporter(cancelOnly = false) {
  let complete;
  const done = new Promise(resolve => {
    complete = resolve;
  });
  const reports = {};
  async function handle(req, res, url) {
    if (url.pathname !== '/native-result' || req.method !== 'POST') return false;
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        res.writeHead(413).end();
        complete({ failure: 'Oversized report' });
        return true;
      }
    }
    try {
      Object.assign(reports, JSON.parse(body));
      res.end();
      if (reports.completed || reports.failure) complete(reports);
    } catch (error) {
      res.writeHead(400).end();
      complete({ failure: error.message });
    }
    return true;
  }
  const script = `
    const report={userAgent:navigator.userAgent};
    try {
      for (const [key,file] of ${JSON.stringify(
        cancelOnly
          ? [['cancellation', 'cancel']]
          : [
              ['result', 'page'],
              ['streams', 'streams'],
              ['httpDom', 'http-dom'],
              ['reconnect', 'reconnect']
            ]
      )}) {
        let timeout;
        try {
          report[key]=await Promise.race([
            (await import('/'+file+'.js')).run(),
            new Promise((_,reject)=>{ timeout=setTimeout(()=>reject(new Error(key+' timed out after 45s')),45000); })
          ]);
        } catch(error) {
          report.caseFailures ??= {};
          report.caseFailures[key]=String(error)+' '+String(error.stack || '');
          report.diagnostics={httpDom:window.httpDomDiagnostics,reconnect:window.reconnectDiagnostics};
        } finally { clearTimeout(timeout); }
        await fetch('/native-result',{method:'POST',body:JSON.stringify({[key]:report[key]})});
      }
      report.completed=!report.caseFailures;
      if (report.caseFailures) report.failure=JSON.stringify(report.caseFailures);
    } catch(error) {report.failure=String(error) + ' ' + String(error.stack || '');report.diagnostics=window.reconnectDiagnostics;}
    await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
  `;
  return { done, handle, script, reports };
}
export async function runNativeIframe(bundle, base, url, reporter) {
  const ini = await readFile(
    path.join(bundle, process.platform === 'win32' ? 'application.ini' : 'Contents/Resources/application.ini'),
    'utf8'
  );
  const version = /^Version=(.+)$/mu.exec(ini)?.[1].trim();
  const buildId = /^BuildID=(.+)$/mu.exec(ini)?.[1].trim();
  assert.ok(version && buildId);
  const profile = path.join(base, 'firefox-profile');
  await mkdir(profile);
  const browser = spawn(
    path.join(bundle, process.platform === 'win32' ? 'firefox.exe' : 'Contents/MacOS/firefox'),
    ['-no-remote', '-headless', '-profile', profile, url],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let stderr = '';
  browser.stderr.on('data', chunk => {
    stderr = (stderr + chunk).slice(-65536);
  });
  const closed = once(browser, 'close');
  let timer;
  try {
    const result = await Promise.race([
      reporter.done,
      new Promise(resolve => {
        timer = setTimeout(() => resolve({ failure: 'Native browser timed out', ...reporter.reports }), 180000);
      }),
      closed.then(([code]) => ({ failure: 'Browser exited before completion: ' + code }))
    ]);
    assert.ok(!result.userAgent || result.userAgent.endsWith(' Firefox/' + version.split('.')[0] + '.0'));
    return { browser: 'Firefox/' + version, buildId, ...result };
  } finally {
    clearTimeout(timer);
    if (process.platform === 'win32' && browser.exitCode === null)
      execFileSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    else browser.kill('SIGTERM');
    await closed;
    await writeFile(path.join(base, 'firefox.stderr.txt'), stderr);
  }
}

export async function runSafariIframe(url, reporter, direct = false) {
  const version = execFileSync(
    '/usr/libexec/PlistBuddy',
    ['-c', 'Print :CFBundleShortVersionString', '/Applications/Safari.app/Contents/Info.plist'],
    { encoding: 'utf8' }
  ).trim();
  if (direct) {
    let timeout;
    try {
      execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', url]);
      const result = await Promise.race([
        reporter.done,
        new Promise(resolve => {
          timeout = setTimeout(() => resolve({ ...reporter.reports, failure: 'Safari direct report timeout' }), 180000);
        })
      ]);
      assert.ok(!result.userAgent || /Version\/.+Safari\//u.test(result.userAgent));
      return { browser: 'Safari/' + version, transport: 'native-open', ...result };
    } finally {
      clearTimeout(timeout);
    }
  }
  const portServer = createServer();
  portServer.listen(0, '127.0.0.1');
  await once(portServer, 'listening');
  const port = portServer.address().port;
  await new Promise(resolve => portServer.close(resolve));
  const driver = spawn('/usr/bin/safaridriver', ['-p', String(port)], { stdio: 'ignore' });
  const closed = once(driver, 'close');
  const endpoint = 'http://127.0.0.1:' + port;
  let sessionId, timer;
  async function command(route, body, method = 'POST') {
    const response = await fetch(endpoint + route, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const json = await response.json();
    assert.ok(response.ok, JSON.stringify(json));
    return json.value;
  }
  try {
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      try {
        ready = (await fetch(endpoint + '/status')).ok;
      } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(ready, 'Safari driver unavailable');
    const session = await command('/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
    sessionId = session.sessionId;
    await command('/session/' + sessionId + '/url', { url });
    const result = await Promise.race([
      reporter.done,
      new Promise(resolve => {
        timer = setTimeout(() => resolve({ ...reporter.reports, failure: 'Safari report timeout' }), 180000);
      })
    ]);
    assert.ok(!result.userAgent || /Version\/.+Safari\//u.test(result.userAgent));
    return { browser: 'Safari/' + version, driverVersion: session.capabilities?.browserVersion, ...result };
  } finally {
    clearTimeout(timer);
    if (sessionId) await command('/session/' + sessionId, undefined, 'DELETE');
    driver.kill('SIGTERM');
    await closed;
  }
}

export async function runReportedChrome(base, url, reporter, executable) {
  const chrome = await launchProfileChrome(base, executable);
  let timer;
  try {
    await chrome.client.send('Target.createTarget', { url });
    const result = await Promise.race([
      reporter.done,
      new Promise(resolve => {
        timer = setTimeout(() => resolve({ ...reporter.reports, failure: 'Chrome report timeout' }), 180000);
      })
    ]);
    return { browser: chrome.version.product, ...result };
  } finally {
    clearTimeout(timer);
    await chrome.stop();
  }
}
