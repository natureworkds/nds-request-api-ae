import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { chromium, expect } from '@playwright/test';
const url = process.argv[2];
const fixture = process.argv[3];
if (!url || !fixture) throw new Error('Pass the running isolated host URL and its explicit fixture directory');
const pageFile = path.resolve(fixture, 'src/pages/index/(index).vue');
const original = await readFile(pageFile, 'utf8');
const marker = /const status\s*=\s*ref\('idle'\)/;
if (!marker.test(original)) throw new Error('Not the owned runtime test fixture');
const streams = new Set();
const server = createServer((request, response) => {
  response.setHeader('access-control-allow-origin', '*');
  response.setHeader('access-control-allow-headers', '*');
  if (request.method === 'OPTIONS') {
    response.writeHead(204).end();
    return;
  }
  if (request.url === '/events') {
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    streams.add(response);
    response.on('close', () => streams.delete(response));
    response.write('data: event-ok\n\n');
  } else response.writeHead(200, { 'content-type': 'application/json' }).end('{"code":200,"data":{"value":"http-ok"}}');
});
const sockets = new WebSocketServer({ server });
sockets.on('connection', socket =>
  socket.on('message', message => socket.send(message.toString() === 'ping' ? 'pong' : 'ws-' + message))
);
await new Promise(resolve => server.listen(9531, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: process.env.NDS_TEST_CHANNEL ?? 'chrome', headless: true });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(url);
  await expect(page.getByTestId('state')).toHaveText('idle');
  assert.equal(streams.size, 0);
  assert.equal(sockets.clients.size, 0);
  async function start() {
    await page.getByRole('button', { name: 'Start protocols', exact: true }).click();
    for (const message of ['http-ok', 'event-ok', 'ws-browser'])
      await expect(page.getByTestId('messages')).toContainText(message);
    await expect.poll(() => streams.size).toBe(1);
    await expect.poll(() => sockets.clients.size).toBe(1);
  }
  await start();
  await page.getByRole('button', { name: 'Destroy instance', exact: true }).click();
  await expect(page.getByTestId('state')).toHaveText('disposed');
  await expect.poll(() => streams.size).toBe(0);
  await expect.poll(() => sockets.clients.size).toBe(0);
  await start();
  await writeFile(pageFile, original.replace(marker, "const status = ref('idle-hmr')"));
  await expect(page.getByTestId('state')).toHaveText('idle-hmr');
  await expect.poll(() => streams.size).toBe(0);
  await expect.poll(() => sockets.clients.size).toBe(0);
  await new Promise(resolve => setTimeout(resolve, 1100));
  assert.equal(streams.size, 0);
  assert.equal(sockets.clients.size, 0);
  assert.deepEqual(errors, []);
  await mkdir('.workbuddy/verification', { recursive: true });
  await page.screenshot({ path: '.workbuddy/verification/browser-runtime.png' });
  const result = {
    browser: browser.version(),
    node: process.version,
    platform: process.platform,
    actualProtocols: ['http', 'sse', 'websocket'],
    destroy: true,
    hmr: true,
    remainingSse: streams.size,
    remainingWs: sockets.clients.size,
    errors
  };
  await writeFile('.workbuddy/verification/browser-runtime.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  console.log('BROWSER DIAGNOSTICS', JSON.stringify({ errors, sse: streams.size, ws: sockets.clients.size }));
  throw error;
} finally {
  await browser.close();
  await writeFile(pageFile, original);
  for (const stream of streams) stream.destroy();
  for (const socket of sockets.clients) socket.terminate();
  sockets.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
