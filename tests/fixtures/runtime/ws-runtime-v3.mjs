import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { createNdsAPI } from '../../../ae/dist/client/index.js';
import { createWsClient } from '../../../ae/dist/client/ws.js';
import { getState } from '../../../ae/dist/client/core/state.js';
export { session, deferred, until } from './recovery-runtime-v3.mjs';

/** Actual HTTP + native Node22 WebSocket, with an explicit location shim, not browser acceptance. */
export async function withWs(run) {
  const requests = [],
    upgrades = [],
    messages = [],
    instances = [],
    issued = new Map(),
    gates = new Map();
  const responses = new Set(),
    sockets = new Set();
  const overrides = new Map();
  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    const path = new URL(req.url, 'http://fixture.invalid').pathname;
    const fresh = req.headers.authorization?.startsWith('Bearer new-') ?? false;
    const entry = {
      path,
      method: req.method,
      body: body ? JSON.parse(body) : undefined,
      credential: fresh ? 'new' : req.headers.authorization ? 'old' : 'none'
    };
    requests.push(entry);
    if (gates.has(path)) await gates.get(path).promise;
    if (overrides.has(path)) {
      await overrides.get(path)(req, res, entry);
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    if (path === '/redirect') {
      res.writeHead(302, { Location: '/must-not-contact' }).end();
      return;
    }
    if (path === '/forbidden') {
      res.writeHead(403).end('{"code":"FORBIDDEN"}');
      return;
    }
    if (path === '/invalid') {
      res.writeHead(401).end('{"code":"AUTH_INVALID"}');
      return;
    }
    if (path === '/unknown') {
      res.writeHead(401).end('{"code":"UNKNOWN"}');
      return;
    }
    if (['/expired', '/always-expired', '/http', '/events'].includes(path) && (!fresh || path === '/always-expired')) {
      res.writeHead(401).end('{"code":"AUTH_EXPIRED"}');
      return;
    }
    if (path === '/http') {
      res.end('{"value":"generated-http"}');
      return;
    }
    if (path === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      responses.add(res);
      res.on('close', () => responses.delete(res));
      res.write('data: generated-sse\n\n');
      return;
    }
    const ticket = 'fixture-' + crypto.randomUUID();
    issued.set(ticket, { ...entry.body, consumed: false });
    entry.ticketId = issued.size;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ ticket, expiresAt: new Date(Date.now() + 30000).toISOString() }));
  });
  const ws = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://fixture.invalid'),
      ticket = issued.get(url.searchParams.get('ticket'));
    upgrades.push({
      path: url.pathname,
      connectionId: url.searchParams.get('connectionId'),
      keys: [...url.searchParams.keys()],
      accepted: false,
      credentialHeader: !!req.headers.authorization
    });
    if (
      url.pathname === '/reject' ||
      !ticket ||
      ticket.consumed ||
      ticket.connectionId !== url.searchParams.get('connectionId')
    ) {
      socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n', () => socket.destroy());
      return;
    }
    ticket.consumed = true;
    upgrades.at(-1).accepted = true;
    ws.handleUpgrade(req, socket, head, client => ws.emit('connection', client, req));
  });
  ws.on('connection', (client, req) => {
    client.path = new URL(req.url, 'http://fixture.invalid').pathname;
    sockets.add(client);
    client.on('close', () => sockets.delete(client));
    client.on('message', (value, binary) => {
      const text = value.toString();
      messages.push({ path: client.path, bytes: value.byteLength, binary });
      if (client.path === '/no-pong') return;
      if (text === 'expire') client.close(4401, 'expired');
      else if (text === 'forbid') client.close(4403, 'forbidden');
      else if (text === 'disconnect') client.terminate();
      else client.send(text === 'ping' ? 'pong' : value, { binary });
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const previous = globalThis.window;
  globalThis.window = { location: new URL(baseURL) };
  const create = async (config = {}) => {
    const instance = await createNdsAPI({
      origins: [{ tag: 'backend', baseURL, auth: 'none', concurrency: 2 }],
      ...config
    });
    const state = getState(instance);
    instances.push(instance);
    return {
      instance,
      state,
      client: (options = {}) =>
        createWsClient(instance, {
          origin: 'backend',
          path: '/echo',
          ticket: { origin: 'backend', path: '/ticket', audience: 'fixture' },
          ...options
        })
    };
  };
  try {
    return await run({
      baseURL,
      server,
      ws,
      sockets,
      responses,
      requests,
      upgrades,
      messages,
      issued,
      gates,
      overrides,
      create
    });
  } finally {
    for (const instance of instances) instance.destroy();
    for (const gate of gates.values()) gate.resolve();
    for (const response of responses) response.destroy();
    for (const client of sockets) client.terminate();
    ws.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    globalThis.window = previous;
    assert.ok(instances.every(instance => instance.state === 'destroyed'));
  }
}

export function authConfig(fixture, store, recovery) {
  return {
    origins: [{ tag: 'backend', baseURL: fixture.baseURL, concurrency: 2 }],
    auth: {
      provider: store.provider,
      inheritOrigins: ['backend'],
      fallback: { type: 'http', scheme: 'bearer' },
      recovery
    }
  };
}
