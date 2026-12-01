import assert from 'node:assert/strict';
import { createServer } from 'node:http';

import { readRuoyiEnv, loginLiveRuoyi } from './alpha12-templ-ruoyi-helper-v3.mjs';
export async function createRuoyiProxy(envPath, bundle, reporter, runtime = {}) {
  const cfg = await readRuoyiEnv(envPath, runtime);
  const clientId = cfg.clientId;
  const baseURL = cfg.baseURL;
  let liveToken = '';
  const wireRequests = [];

  const server = createServer(async (reqMessage, res) => {
    const url = new URL(reqMessage.url, 'http://127.0.0.1');
    if (await reporter.handle(reqMessage, res, url)) return;
    const json = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (url.pathname === '/wire-count') return json(200, { total: wireRequests.length });
    if (url.pathname === '/test-token') {
      try {
        liveToken = await loginLiveRuoyi(cfg);
        return json(200, { ok: true, token: liveToken, clientId });
      } catch {
        return json(502, { ok: false, error: 'Test login failed' });
      }
    }
    if (url.pathname === '/probe.js') {
      res.setHeader('content-type', 'text/javascript');
      return res.end(bundle);
    }
    if (url.pathname === '/') {
      res.setHeader('content-type', 'text/html');
      return res.end(
        `<!doctype html><body><script type="module">
          const report={userAgent:navigator.userAgent};
          try{report.result=await (await import('/probe.js')).run();report.completed=true;}
          catch(error){report.failure=String(error)+' '+String(error.stack||'');}
          await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
        </script></body>`
      );
    }
    if (url.pathname.startsWith('/ruoyi/')) {
      const target = baseURL + url.pathname.slice('/ruoyi'.length) + url.search;
      const fwdHeaders = {};
      for (const [k, v] of Object.entries(reqMessage.headers))
        if (!['host', 'connection', 'content-length'].includes(k)) fwdHeaders[k] = v;
      const bodyChunks = [];
      for await (const c of reqMessage) bodyChunks.push(c);
      const hasBody = !['GET', 'HEAD'].includes(reqMessage.method) && bodyChunks.length > 0;
      const up = await fetch(target, {
        method: reqMessage.method,
        headers: fwdHeaders,
        body: hasBody ? Buffer.concat(bodyChunks) : undefined
      });
      const buf = Buffer.from(await up.arrayBuffer());
      wireRequests.push({
        method: reqMessage.method,
        path: url.pathname + url.search,
        hasAuthorization: Boolean(reqMessage.headers.authorization),
        hasClientid: Boolean(reqMessage.headers.clientid),
        status: up.status
      });
      res.writeHead(up.status, { 'content-type': up.headers.get('content-type') ?? 'application/json' });
      return res.end(buf);
    }
    res.writeHead(404).end();
  });

  return { server, wireRequests, getToken: () => liveToken };
}
