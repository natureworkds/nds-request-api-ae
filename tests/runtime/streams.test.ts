import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import { NdsAPI } from '../../ae/dist/client/core.js';
import { SseClient, createSsePool } from '../../ae/dist/client/sse.js';
import { WsClient, createWsPool } from '../../ae/dist/client/ws.js';
const responses = new Set<ServerResponse>();
const eventIds: (string | undefined)[] = [];
let sseConnections = 0;
const server = createServer((request, response) => {
  if (request.url === '/204') {
    response.statusCode = 204;
    response.end();
    return;
  }
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  responses.add(response);
  response.on('close', () => responses.delete(response));
  if (request.url === '/reconnect') {
    eventIds.push(request.headers['last-event-id'] as string | undefined);
    sseConnections++;
    response.write(
      sseConnections === 1
        ? 'id: event-1\r\nevent: update\r\ndata: 第一行\r\ndata: 第二行\r\nretry: 5\r\n\r\n'
        : 'data: reconnected\n\n'
    );
    if (sseConnections === 1) response.end();
  } else {
    const bytes = Buffer.from('id: split\r\ndata: 跨块\r\n\r\n');
    // Split UTF-8 characters and CRLF boundaries across writes.
    response.write(bytes.subarray(0, 20));
    setTimeout(() => {
      if (!response.destroyed) response.write(bytes.subarray(20));
    }, 5);
  }
});
const websocketServer = new WebSocketServer({ server });
let wsConnections = 0;
websocketServer.on('connection', (socket, request) => {
  wsConnections++;
  socket.on('message', message => {
    if (request.url === '/silent') return;
    const value = message.toString();
    socket.send(value === 'ping' ? 'pong' : `echo:${value}`);
  });
  if (request.url === '/close') setTimeout(() => socket.close(1001, 'server restart'), 10);
});
let baseURL: string;
before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  baseURL = `http://127.0.0.1:${address.port}`;
});
after(async () => {
  for (const response of responses) response.destroy();
  for (const client of websocketServer.clients) client.terminate();
  websocketServer.close();
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
});
async function until(check: () => boolean, message: string): Promise<void> {
  const deadline = Date.now() + 3000;
  while (!check()) {
    if (Date.now() >= deadline) assert.fail(message);
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}
const owner = () => new NdsAPI({ origins: [{ tag: 'api', baseURL }] });
test('WebSocket 接受握手后立即断开也必须遵守重试上限', async () => {
  const api = owner();
  const pool = createWsPool(api);
  const before = wsConnections;
  let failed = false;
  const client = pool.create({
    url: baseURL.replace('http', 'ws') + '/close',
    retryDelay: 5,
    retryLimit: 1,
    onFailed: () => {
      failed = true;
    }
  });
  try {
    client.connect();
    await until(() => failed, 'Successful handshakes continually reset the reconnect budget');
    assert.equal(wsConnections - before, 2);
    assert.equal(client.pendingTimers, 0);
  } finally {
    api.destroy();
  }
});
test('SSE 实际流、多行 UTF-8、事件类型、Last-Event-ID 与重连', async () => {
  const events: { data: string; event: string; id: string }[] = [];
  const client = new SseClient({
    url: baseURL + '/reconnect',
    onMessage: event => events.push(event),
    retryDelay: 5
  });
  client.connect();
  client.connect();
  await until(() => events.length >= 2, 'SSE did not reconnect');
  assert.deepEqual(events[0], { data: '第一行\n第二行', event: 'update', id: 'event-1' });
  assert.equal(eventIds[1], 'event-1');
  client.destroy();
  client.destroy();
  assert.equal(client.pendingTimers, 0);
  await until(() => responses.size === 0, 'SSE connection leaked');
});
test('SSE 跨块解析、204 停止重连、无 key 独立实例、重配销毁旧实例和 disposeAll 清池', async () => {
  const api = owner();
  const pool = createSsePool(api);
  const messages: string[] = [];
  const one = pool.create({
    url: baseURL + '/split',
    onMessage: message => messages.push(message.data)
  });
  const two = pool.create({ url: baseURL + '/split' });
  assert.notEqual(one, two);
  assert.equal(pool.size, 2);
  one.connect();
  two.connect();
  await until(() => messages.length === 1, 'split SSE not received');
  assert.equal(messages[0], '跨块');
  const old = pool.create({ url: baseURL + '/split' }, 'named');
  old.connect();
  const next = pool.reconfigure('named', { url: baseURL + '/204' });
  assert.notEqual(old, next);
  assert.equal(old.state, 'closed');
  next.connect();
  await until(() => next.state === 'closed', '204 not terminal');
  assert.equal(next.pendingTimers, 0);
  api.destroy();
  assert.equal(pool.size, 0);
  await until(() => responses.size === 0, 'SSE disposeAll leaked connections');
});
test('WebSocket 实际收发、心跳 pong、销毁不重连且无遗留计时器/连接', async () => {
  const received: unknown[] = [];
  const api = owner();
  const pool = createWsPool(api);
  const client = pool.create({
    url: baseURL.replace('http', 'ws') + '/echo',
    onMessage: data => received.push(data),
    heartbeat: {
      message: 'ping',
      isHeartbeatResponse: value => value === 'pong',
      interval: 10,
      pongTimeout: 20
    }
  });
  client.connect();
  client.connect();
  await until(() => client.state === WebSocket.OPEN, 'WS not open');
  client.send('hello');
  await until(() => received.includes('echo:hello'), 'WS echo missing');
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(client.state, WebSocket.OPEN);
  api.destroy();
  assert.equal(client.pendingTimers, 0);
  assert.equal(pool.size, 0);
  await until(() => websocketServer.clients.size === 0, 'WS disposal leaked connection');
});
test('WebSocket 心跳超时不会被 interval 重置，服务器关闭触发重连；重配采用新实例', async () => {
  const closes: number[] = [];
  const api = owner();
  const pool = createWsPool(api);
  const silent = pool.create(
    {
      url: baseURL.replace('http', 'ws') + '/silent',
      retryLimit: 0,
      heartbeat: {
        message: 'ping',
        isHeartbeatResponse: value => value === 'pong',
        interval: 5,
        pongTimeout: 20
      },
      onClose: event => closes.push(event.code)
    },
    'heartbeat'
  );
  silent.connect();
  await until(() => closes.includes(4000), 'Pong deadline continually postponed');
  assert.equal(silent.pendingTimers, 0);
  const before = wsConnections;
  const reconnect = pool.reconfigure('heartbeat', {
    url: baseURL.replace('http', 'ws') + '/close',
    retryDelay: 5
  });
  reconnect.connect();
  await until(() => wsConnections >= before + 2, 'Server close did not reconnect');
  assert.notEqual(silent, reconnect);
  api.destroy();
  assert.equal(reconnect.pendingTimers, 0);
  await until(() => websocketServer.clients.size === 0, 'WS reconnect leaked connection');
});
