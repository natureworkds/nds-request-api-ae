import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function parseMultipart(contentType, buf) {
  const match = /boundary=([^\s;]+)/u.exec(contentType ?? '');
  if (!match) return { note: '', size: 0, filename: '' };
  const boundary = '--' + match[1].replace(/^"|"$/gu, '');
  const parts = buf.toString('latin1').split(boundary).slice(1, -1);
  let note = '',
    size = 0,
    filename = '';
  for (const part of parts) {
    const sep = part.indexOf('\r\n\r\n');
    if (sep < 0) continue;
    const head = part.slice(0, sep);
    const body = part.slice(sep + 4, part.endsWith('\r\n') ? -2 : undefined);
    if (head.includes('name="note"')) note = Buffer.from(body, 'latin1').toString('utf8');
    if (head.includes('name="file"')) {
      size = Buffer.from(body, 'latin1').length;
      filename = /filename="([^"]+)"/u.exec(head)?.[1] ?? 'blob';
    }
  }
  return { note, size, filename };
}

export function createBehaviorServer(bundleBytes, reporter) {
  const sse = new Set();
  const ws = new WebSocketServer({ noServer: true });
  const tickets = new Map();
  const idemJobs = new Map();
  let activeHttp = 0;
  let seq = 0;
  const stats = { totalHttp: 0, sseConnections: 0, wsTickets: 0, wsUpgrades: 0, wsMessages: [], paths: [] };

  const snapshot = () => ({ ...stats, activeHttp, activeSse: sse.size, activeWs: ws.clients.size });

  async function handle(req, res) {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (await reporter.handle(req, res, url)) return;
    if (url.pathname === '/counts') {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(snapshot()));
    }
    if (url.pathname === '/probe.js') {
      res.setHeader('content-type', 'text/javascript');
      return res.end(bundleBytes);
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
    if (!url.pathname.startsWith('/api/')) return res.writeHead(404).end();

    activeHttp++;
    stats.totalHttp++;
    stats.paths.push(req.method + ' ' + url.pathname);
    res.once('close', () => {
      activeHttp = Math.max(0, activeHttp - 1);
    });

    const json = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };

    try {
      const p = url.pathname.slice(4);
      if (p === '/auth/public') return json(200, { ok: true, scheme: 'public' });
      if (p === '/auth/bearer' || p === '/auth/oauth2') {
        const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/u, '');
        return json(200, { ok: true, scheme: 'bearer:' + token });
      }
      if (p === '/auth/api-key-header' || p === '/auth/or') {
        return json(200, { ok: true, scheme: 'header:' + String(req.headers['x-api-key'] ?? '') });
      }
      if (p === '/auth/api-key-query') {
        if (req.headers['x-trigger-403'] === '1') return json(403, { code: 'FORBIDDEN', detail: 'triggered' });
        return json(200, { ok: true, scheme: 'query:' + String(url.searchParams.get('api_key') ?? '') });
      }
      if (p === '/auth/and') {
        return json(200, {
          ok: true,
          scheme: 'and:' + String(req.headers['x-api-key'] ?? '') + ':' + String(url.searchParams.get('api_key') ?? '')
        });
      }
      if (p === '/auth/basic') {
        const decoded = Buffer.from(
          String(req.headers.authorization ?? '').replace(/^Basic\s+/u, ''),
          'base64'
        ).toString('utf8');
        return json(200, { ok: true, scheme: 'basic:' + decoded });
      }
      if (p === '/auth/cookie') return json(200, { ok: true, scheme: 'cookie' });
      if (p === '/auth/custom') {
        const val = String(req.headers.authorization ?? '').replace(/^Fixture\s+/u, '');
        return json(200, { ok: true, scheme: 'custom:' + val });
      }
      if (p.startsWith('/complex/projection/')) {
        const id = decodeURIComponent(p.slice('/complex/projection/'.length));
        if (id === 'mode-201') return json(201, { createdId: 'new-1' });
        if (id === 'mode-204') return res.writeHead(204).end();
        if (id === 'mode-400' || id === 'mode-409' || id === 'mode-422') {
          const st = Number(id.slice(5));
          return json(st, { code: 'ERR_' + st, detail: 'declared-' + st });
        }
        return json(200, {
          code: 200,
          data: { id, title: String(url.searchParams.get('q') ?? ''), tags: [String(req.headers['x-trace'] ?? '')] }
        });
      }
      if (p === '/complex/media' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8'));
        if (body.kind === 'json') return json(200, { kind: 'json', ok: true });
        if (body.kind === 'text') {
          res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
          return res.end('plain-text-ok');
        }
        res.writeHead(200, { 'content-type': 'application/octet-stream' });
        return res.end(Buffer.from([1, 2, 3, 4]));
      }
      if (p === '/complex/urlencoded' && req.method === 'POST') {
        const form = new URLSearchParams((await readBody(req)).toString('utf8'));
        return json(200, { receivedLabel: form.get('label') ?? '', count: form.get('count') ?? '' });
      }
      if (p === '/complex/multipart' && req.method === 'POST') {
        const buf = await readBody(req);
        return json(200, parseMultipart(req.headers['content-type'], buf));
      }
      if (p === '/helpers/jobs' && req.method === 'POST') {
        const key = String(req.headers['idempotency-key'] ?? '');
        const body = JSON.parse((await readBody(req)).toString('utf8'));
        if (!idemJobs.has(key)) {
          idemJobs.set(key, body.task);
          res.writeHead(200, { 'content-type': 'application/json', 'content-length': '100', connection: 'close' });
          res.flushHeaders();
          res.write('{"incomplete":', () => setTimeout(() => req.socket.destroy(), 15));
          return;
        }
        if (idemJobs.get(key) !== body.task) return json(409, { code: 'IDEMPOTENCY_KEY_CONFLICT', detail: 'mismatch' });
        return json(200, { jobId: key, replayed: true });
      }
      if (p === '/helpers/items') {
        const tag = String(url.searchParams.get('tag') ?? '');
        if (tag === 'fail-409') return json(409, { code: 'ERR_409', detail: 'fail' });
        if (tag.startsWith('slow')) await new Promise(r => setTimeout(r, 80));
        if (!res.writableEnded) return json(200, { tag, seq: ++seq });
      }
      if (p === '/streams/sse') {
        stats.sseConnections++;
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
        sse.add(res);
        res.once('close', () => sse.delete(res));
        res.write('data: event-1\n\ndata: event-2\n\n');
        return;
      }
      if (p === '/ws/ticket' && req.method === 'POST') {
        stats.wsTickets++;
        const input = JSON.parse((await readBody(req)).toString('utf8'));
        const ticket = randomUUID();
        tickets.set(ticket, input.connectionId);
        res.setHeader('cache-control', 'no-store');
        return json(200, { ticket, expiresAt: new Date(Date.now() + 30000).toISOString() });
      }
      return res.writeHead(404).end();
    } catch (error) {
      if (!res.headersSent) res.writeHead(500).end(String(error));
    }
  }

  function upgrade(req, socket, head) {
    const url = new URL(req.url, 'http://127.0.0.1');
    const ticket = url.searchParams.get('ticket');
    if (
      url.pathname !== '/api/ws/socket' ||
      !tickets.has(ticket) ||
      tickets.get(ticket) !== url.searchParams.get('connectionId')
    ) {
      return socket.destroy();
    }
    tickets.delete(ticket);
    ws.handleUpgrade(req, socket, head, client => {
      stats.wsUpgrades++;
      client.on('message', data => {
        const msg = data.toString();
        stats.wsMessages.push(msg);
        client.send('echo:' + msg);
      });
    });
  }

  function close() {
    for (const r of sse) r.end();
    for (const c of ws.clients) c.terminate();
    ws.close();
  }

  return { handle, upgrade, snapshot, close };
}
