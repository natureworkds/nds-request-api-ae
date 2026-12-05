import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { streamPressureFixture } from './stream-profile-server-v3.mjs';
import { helperProfileFixture } from './helper-profile-server-v3.mjs';
import { retryStateFixture } from './retry-profile-server-v3.mjs';
import { queueProfileFixture } from './queue-profile-server-v3.mjs';
import { controlProfileFixture } from './control-profile-server-v3.mjs';

const root = path.resolve(import.meta.dirname, '..');
const profile = process.argv[2]
  ? JSON.parse(await readFile(path.resolve(process.argv[2]), 'utf8'))
  : { output: '.workbuddy/dev16-runtime-20261109' };
const base = path.resolve(root, profile.output);
if (!base.startsWith(path.join(root, '.workbuddy') + path.sep)) throw new Error('Invalid profile output');
if (profile.controlPort !== undefined && profile.controlPort !== 9561) throw new Error('Unexpected control port');
const directory = path.join(base, 'dist');
const pressure = profile.streamPressure
  ? streamPressureFixture({ initialSseByte: profile.initialSseByte === true, closeAudit: profile.closeAudit === true, sendMeter: profile.sendMeter === true })
  : undefined;
const listenPort = profile.listenPort ?? 9560;
if (!Number.isInteger(listenPort) || listenPort < 0 || listenPort > 65535) throw new Error('Invalid fixture port');
let clientOrigin = profile.clientOrigin ?? 'http://127.0.0.1:9560';
if (!/^http:\/\/127\.0\.0\.1:\d+$/u.test(clientOrigin)) throw new Error('Unexpected local client origin');
const requests = [],
  sockets = new Set(),
  events = new Set(),
  held = new Map(),
  tickets = new Map();
const staticRequests = profile.traceStaticRequests ? [] : undefined;
const staticResponses = profile.traceStaticRequests ? [] : undefined;
let activeHttp = 0,
  totalProtocolHttp = 0,
  peakHttp = 0,
  peakSse = 0,
  peakWs = 0,
  upgrades = 0;
const summary = () => ({
  requests,
  ...(profile.boundedHistory ? { totalProtocolHttp } : {}),
  activeHttp: activeHttp + (helpers?.summary().active ?? 0),
  activeSse: events.size,
  activeWs: sockets.size,
  peakHttp,
  peakSse,
  peakWs,
  upgrades,
  pressure: pressure?.counts,
  ...(staticRequests ? { staticRequests, staticResponses } : {}),
  ...(profile.closeAudit && pressure ? { wsCloses: pressure.closes } : {}),
  ...(profile.sendMeter && pressure ? { wsSends: pressure.frames } : {}),
  ...(retryState ? { retryState: retryState.summary() } : {}),
  ...(queueCases ? { queueCases: queueCases.summary() } : {}),
  ...(controlCases ? { controlCases: controlCases.summary() } : {}),
  ...(helpers ? { helpers: helpers.summary() } : {})
});
const json = (res, body, status = 200) => {
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'x-profile': 'synthetic',
    'access-control-allow-origin': clientOrigin
  });
  res.end(JSON.stringify(body));
};
const finish = (res, value) => {
  if (profile.lateBody && res.headersSent) return res.end('late-body"},"authorized":true}');
  return json(res, { code: 500, data: { value }, authorized: false });
};
const helpers = profile.helperContexts ? helperProfileFixture(json) : undefined;
const retryState = profile.retryState ? retryStateFixture(json) : undefined;
const queueCases = profile.queueCases ? queueProfileFixture(json) : undefined;
const controlCases = profile.controlCases ? controlProfileFixture(json, tickets) : undefined;
const handleRequest = async (req, res) => {
  res.setHeader('access-control-allow-origin', clientOrigin);
  res.setHeader('access-control-allow-headers', 'authorization,content-type,x-profile-case');
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://fixture.invalid');
  try {
    if (profile.boundedHistory && url.pathname === '/control/reset-history' && req.method === 'POST') {
      if (activeHttp || events.size || sockets.size) return json(res, { reset: false }, 409);
      requests.length = 0;
      return json(res, { reset: true });
    }
    if (url.pathname === '/control/state') return json(res, summary());
    const emission = pressure?.control(url, events);
    if (emission) return json(res, emission);
    const handoff = controlCases?.control(url);
    if (handoff) return json(res, handoff);
    if (url.pathname === '/control/release' && req.method === 'POST') {
      const batch = url.searchParams.get('batch');
      helpers?.release(batch);
      for (const pending of held.get(batch) ?? []) if (!pending.destroyed) finish(pending, batch);
      held.delete(batch);
      return json(res, { released: true });
    }
    if (/^\/(runtime|other|recovery)\//u.test(url.pathname)) {
      totalProtocolHttp++;
      const route = url.pathname.replace(/^\/(runtime|other|recovery)/u, '');
      const batch = url.searchParams.get('batch');
      const credential =
        req.headers.authorization === 'Bearer synthetic-global'
          ? 'global'
          : req.headers.authorization === 'Bearer synthetic-local'
            ? 'local'
            : req.headers.authorization === 'Bearer synthetic-fresh'
              ? 'fresh'
              : req.headers.authorization === 'Bearer synthetic-old'
                ? 'old'
                : req.headers.authorization
                  ? 'unexpected'
                  : 'none';
      requests.push({
        path: url.pathname,
        method: req.method,
        batch,
        label: url.searchParams.get('label'),
        credential,
        scenario: req.headers['x-profile-case'] ?? null,
        ...(profile.checkpoint ? { lastEventId: req.headers['last-event-id'] ?? null } : {})
      });
      if (retryState?.handle(req, res, url, route)) return;
      if (queueCases?.handle(req, res, url, route)) return;
      if (controlCases && (await controlCases.handle(req, res, url, route))) return;
      if (helpers && route === '/write') return await helpers.write(req, res);
      if (url.pathname === '/recovery/denied') {
        if (profile.failureHeap) return json(res, { code: 'REJECTED', requestNumber: totalProtocolHttp }, 401);
        if (credential !== 'fresh') return json(res, { code: 'REJECTED' }, 401);
        return json(res, { code: 500, data: { value: 'recovered' }, authorized: true });
      }
      if (route === '/hold') {
        activeHttp++;
        peakHttp = Math.max(peakHttp, activeHttp);
        if (!held.has(batch)) held.set(batch, new Set());
        held.get(batch).add(res);
        res.once('close', () => {
          activeHttp--;
          held.get(batch)?.delete(res);
        });
        if (profile.lateBody && batch?.startsWith('body-')) {
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
          res.write('{"code":500,"data":{"value":"');
          res.flushHeaders();
        }
        return;
      }
      if (route === '/events') {
        if (pressure && url.pathname === '/recovery/events' && credential !== 'fresh')
          return json(res, { code: 'AUTH_EXPIRED' }, 401);
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
        events.add(res);
        pressure?.sse(req, res);
        peakSse = Math.max(peakSse, events.size);
        res.once('close', () => events.delete(res));
        res.flushHeaders();
        if (profile.sseWarmupComment) {
          const timer=setTimeout(()=>{if(!res.destroyed)res.write(': warmup\n\n');},50);
          res.once('close',()=>clearTimeout(timer));
        }
        return;
      }
      if (route === '/ticket') {
        if (pressure && url.pathname === '/recovery/ticket' && credential !== 'fresh')
          return json(res, { code: 'AUTH_EXPIRED' }, 401);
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
    if (staticRequests && staticRequests.length < 256) staticRequests.push(url.pathname);
    const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(directory + path.sep)) return res.writeHead(403).end();
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': ({ '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html' })[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
      ...(profile.staticConnectionClose ? { connection: 'close' } : {})
    });
    if (staticResponses && staticResponses.length < 256)
      staticResponses.push({ path: url.pathname, status: res.statusCode, sha256: createHash('sha256').update(body).digest('hex') });
    res.end(body);
  } catch (error) {
    if (!res.headersSent) res.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
    if (staticResponses && staticResponses.length < 256)
      staticResponses.push({ path: url.pathname, status: res.statusCode, error: error.code ?? error.name, sha256: createHash('sha256').update('Fixture failure').digest('hex') });
    res.end('Fixture failure');
  }
};
const server = http.createServer(handleRequest);
const control = profile.controlPort
  ? http.createServer((req, res) => {
      if (!req.url.startsWith('/control/') && !req.url.startsWith('/other/')) return res.writeHead(404).end();
      void handleRequest(req, res);
    })
  : undefined;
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
  if (pressure) {
    pressure.socket(client);
    return;
  }
  client.on('message', () => {
    for (let i = 0; i < 10; i++) client.send('frame-' + i);
  });
});
await new Promise(resolve => server.listen(listenPort, '127.0.0.1', resolve));
const servingOrigin = 'http://127.0.0.1:' + server.address().port;
if (!profile.clientOrigin) clientOrigin = servingOrigin;
if (control) await new Promise(resolve => control.listen(profile.controlPort, '127.0.0.1', resolve));
console.log(JSON.stringify({ pid: process.pid, url: servingOrigin }));
await new Promise(resolve => {
  if (process.connected) {
    process.once('disconnect', resolve);
    process.once('message', message => {
      if (message === 'finish-rl30') {
        process.disconnect();
        resolve();
      }
    });
  }
  process.once('SIGTERM', resolve);
  process.once('SIGINT', resolve);
});
for (const socket of sockets) socket.terminate();
for (const response of events) response.destroy();
server.closeAllConnections();
await new Promise(resolve => server.close(resolve));
if (control) {
  control.closeAllConnections();
  await new Promise(resolve => control.close(resolve));
}
await writeFile(path.join(base, 'network.json'), JSON.stringify(summary(), null, 2) + '\n');
