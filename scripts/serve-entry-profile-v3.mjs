import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  base = path.resolve(root, process.argv[2] ?? '.workbuddy/dev16-20261109');
if (!base.startsWith(path.join(root, '.workbuddy') + path.sep)) throw new Error('Profile output must be in .workbuddy');
const requests = [],
  servers = [];
for (const [i, variant] of ['static', 'source', 'lazy'].entries()) {
  const directory = path.join(base, variant, 'dist');
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://fixture.invalid');
    try {
      if (url.pathname === '/api/echo') {
        requests.push({ variant, path: url.pathname, status: 200 });
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(
          JSON.stringify({ code: 200, data: { label: url.searchParams.get('label'), source: 'protocol-fixture' } })
        );
        return;
      }
      if (url.pathname === '/ruoyi/auth/code') {
        requests.push({ variant, path: url.pathname, status: 200, code: 200, fixture: true });
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(
          JSON.stringify({ code: 200, msg: 'Explicit performance fixture', captchaEnabled: false, uuid: 'synthetic' })
        );
        return;
      }
      if (url.pathname === '/favicon.ico') {
        res.writeHead(204).end();
        return;
      }
      const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(directory + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const bytes = await readFile(file);
      res.writeHead(200, {
        'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html',
        'cache-control': file.endsWith('.js') ? 'public, max-age=3600, immutable' : 'no-store'
      });
      res.end(bytes);
    } catch {
      res.writeHead(502).end('Profile fixture failed');
    }
  });
  await new Promise(resolve => server.listen(9550 + i, '127.0.0.1', resolve));
  servers.push(server);
}
await mkdir(base, { recursive: true });
console.log(JSON.stringify({ pid: process.pid, ports: [9550, 9551, 9552] }));
await new Promise(resolve => {
  process.once('message', message => {
    if (message === 'finish-rl30') {
      process.disconnect();
      resolve();
    }
  });
  process.once('SIGTERM', resolve);
  process.once('SIGINT', resolve);
});
for (const server of servers) {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
await writeFile(path.join(base, 'browser-network.json'), JSON.stringify(requests, null, 2) + '\n');
