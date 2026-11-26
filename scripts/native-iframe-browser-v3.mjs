import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Native browser reports only to this run's loopback server.
export function nativeIframeReporter() {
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
      for (const [key,file] of [['result','page'],['streams','streams'],['httpDom','http-dom'],['reconnect','reconnect']]) {
        let timeout;
        try {
          report[key]=await Promise.race([
            (await import('/'+file+'.js')).run(),
            new Promise((_,reject)=>{ timeout=setTimeout(()=>reject(new Error(key+' timed out after 45s')),45000); })
          ]);
        } finally { clearTimeout(timeout); }
        await fetch('/native-result',{method:'POST',body:JSON.stringify({[key]:report[key]})});
      }
      report.completed=true;
    } catch(error) {report.failure=String(error) + ' ' + String(error.stack || '');report.diagnostics=window.reconnectDiagnostics;}
    await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
  `;
  return { done, handle, script, reports };
}
export async function runNativeIframe(bundle, base, url, reporter) {
  const ini = await readFile(path.join(bundle, 'Contents/Resources/application.ini'), 'utf8');
  const version = /^Version=(.+)$/mu.exec(ini)?.[1].trim();
  const buildId = /^BuildID=(.+)$/mu.exec(ini)?.[1].trim();
  assert.ok(version && buildId);
  const profile = path.join(base, 'firefox-profile');
  await mkdir(profile);
  const browser = spawn(
    path.join(bundle, 'Contents/MacOS/firefox'),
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
    browser.kill('SIGTERM');
    await closed;
    await writeFile(path.join(base, 'firefox.stderr.txt'), stderr);
  }
}
