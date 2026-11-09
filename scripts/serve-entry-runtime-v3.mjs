import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { WebSocketServer } from 'ws';

const root = path.resolve(import.meta.dirname, '..');
const base = path.join(root, '.workbuddy/dev16-runtime-20261109');
const directory = path.join(base, 'dist');
const requests = [],
  sockets = new Set(),
  events = new Set(),
  held = new Map(),
  tickets = new Map();
let activeHttp = 0,
  peakHttp = 0,
  peakSse = 0,
  peakWs = 0,
  upgrades = 0;
const summary = () => ({
  requests,
  activeHttp,
  activeSse: events.size,
  activeWs: sockets.size,
  peakHttp,
  peakSse,
  peakWs,
  upgrades
});
const json = (res, body, status = 200) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-profile': 'synthetic' });
  res.end(JSON.stringify(body));
};
const finish = (res, value) => json(res, { code: 500, data: { value }, authorized: false });
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://fixture.invalid');
  try {
    if (url.pathname === '/control/state') return json(res, summary());
    if (url.pathname === '/control/release' && req.method === 'POST') {
      const batch = url.searchParams.get('batch');
      for (const pending of held.get(batch) ?? []) if (!pending.destroyed) finish(pending, batch);
      held.delete(batch);
      return json(res, { released: true });
    }
    if (url.pathname.startsWith('/runtime/') || url.pathname.startsWith('/other/')) {
      const route = url.pathname.replace(/^\/(runtime|other)/u, '');
      const batch = url.searchParams.get('batch');
      const credential =
        req.headers.authorization === 'Bearer synthetic-global'
          ? 'global'
          : req.headers.authorization === 'Bearer synthetic-local'
            ? 'local'
            : req.headers.authorization
              ? 'unexpected'
              : 'none';
      requests.push({
        path: url.pathname,
        method: req.method,
        batch,
        label: url.searchParams.get('label'),
        credential
      });
      if (route === '/hold') {
        activeHttp++;
        peakHttp = Math.max(peakHttp, activeHttp);
        if (!held.has(batch)) held.set(batch, new Set());
        held.get(batch).add(res);
        res.once('close', () => {
          activeHttp--;
          held.get(batch)?.delete(res);
        });
        return;
      }
      if (route === '/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
        events.add(res);
        peakSse = Math.max(peakSse, events.size);
        res.once('close', () => events.delete(res));
        res.flushHeaders();
        return;
      }
      if (route === '/ticket') {
        let text = '';
        for await (const chunk of req) text += chunk;
        const body = JSON.parse(text),
          ticket = randomUUID();
        if (body.audience !== 'entry-profile') return json(res, { code: 'REJECTED' }, 401);
        tickets.set(ticket, body.connectionId);
        return json(res, { ticket, expiresAt: new Date(Date.now() + 30000).toISOString() });
      }
      if (['/failure', '/denied', '/write'].includes(route)) {
        // Exactly one business attempt is counted even when authentication rejects a write.
        return json(res, { code: 'REJECTED' }, route === '/failure' ? 422 : 401);
      }
      if (route === '/malformed') {
        res.writeHead(200, { 'content-type': 'application/json' }).end('{');
        return;
      }
      return json(res, {
        code: 500,
        data: { value: url.searchParams.get('label') ?? 'anonymous' },
        authorized: credential !== 'none'
      });
    }
    if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
    const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(directory + path.sep)) return res.writeHead(403).end();
    res.writeHead(200, {
      'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html',
      'cache-control': 'no-store'
    });
    res.end(await readFile(file));
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end('Fixture failure');
  }
});
const ws = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://fixture.invalid');
  const ticket = url.searchParams.get('ticket');
  if (
    !url.pathname.endsWith('/socket') ||
    !ticket ||
    !tickets.has(ticket) ||
    tickets.get(ticket) !== url.searchParams.get('connectionId')
  ) {
    socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    return;
  }
  tickets.delete(ticket);
  upgrades++;
  ws.handleUpgrade(req, socket, head, client => ws.emit('connection', client, req));
});
ws.on('connection', client => {
  sockets.add(client);
  peakWs = Math.max(peakWs, sockets.size);
  client.once('close', () => sockets.delete(client));
  client.on('message', () => {
    for (let i = 0; i < 10; i++) client.send('frame-' + i);
  });
});
await new Promise(resolve => server.listen(9560, '127.0.0.1', resolve));
console.log(JSON.stringify({ pid: process.pid, url: 'http://127.0.0.1:9560' }));
await new Promise(resolve => {
  process.once('SIGTERM', resolve);
  process.once('SIGINT', resolve);
});
for (const socket of sockets) socket.terminate();
for (const response of events) response.destroy();
server.closeAllConnections();
await new Promise(resolve => server.close(resolve));
await writeFile(path.join(base, 'network.json'), JSON.stringify(summary(), null, 2) + '\n');
