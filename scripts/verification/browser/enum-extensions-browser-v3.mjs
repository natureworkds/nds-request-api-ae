import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { nativeIframeReporter, runReportedChrome } from '../host/native-iframe-browser-v3.mjs';

// Use the common owned-browser lifecycle. This server only echoes bounded synthetic JSON.
export async function verifyEnumExtensionBrowser(base, bundle, cases) {
  const native = nativeIframeReporter(),
    requests = [];
  let active = 0;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (await native.handle(req, res, url)) return;
    if (url.pathname === '/probe.js') {
      res.setHeader('content-type', 'text/javascript');
      return res.end(bundle);
    }
    const match = /^\/api\/([^/]+)\/enum$/u.exec(url.pathname);
    if (match && cases.some(item => item.id === match[1]) && req.method === 'POST') {
      active++;
      try {
        let text = '';
        for await (const chunk of req) {
          text += chunk;
          if (Buffer.byteLength(text) > 4096) return res.writeHead(413).end();
        }
        const body = JSON.parse(text);
        requests.push({ id: match[1], path: url.pathname, method: req.method, body });
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify(body));
      } finally {
        active--;
      }
    }
    if (url.pathname !== '/') return res.writeHead(404).end();
    res.setHeader('content-type', 'text/html');
    res.end(`<!doctype html><script type="module">
      const report={userAgent:navigator.userAgent};
      try{report.result=await(await import('/probe.js')).run();report.completed=true;}
      catch(e){report.failure=String(e)+' '+String(e.stack||'');}
      await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
    </script>`);
  });
  const record = { requests };
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    await mkdir(path.join(base, 'browser'));
    Object.assign(
      record,
      await runReportedChrome(path.join(base, 'browser'), 'http://127.0.0.1:' + server.address().port, native)
    );
    assert.ok(record.completed && !record.failure, record.failure);
    assert.equal(record.result.length, cases.length);
    assert.equal(requests.length, cases.length * 2);
    for (const item of cases) assert.equal(requests.filter(r => r.id === item.id).length, 2);
    assert.equal(active, 0);
    return record;
  } catch (error) {
    record.failure = String(error);
    throw error;
  } finally {
    record.active = active;
    server.closeAllConnections();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    await writeFile(path.join(base, 'browser-result.json'), JSON.stringify(record, null, 2) + '\n');
  }
}
