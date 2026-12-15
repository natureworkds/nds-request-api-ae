import http2 from 'node:http2';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const base = path.resolve(process.argv[2] ?? '.workbuddy/dev16-http-defaults-20261116-final');
if (!base.startsWith(path.resolve('.workbuddy') + path.sep)) throw new Error('Expected local profile output');
const held = new Set(),
  sessions = new Set(),
  requests = [];
let peak = 0;
const json = (res, data) => {
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
};
const server = http2.createSecureServer(
  {
    key: await readFile(path.join(base, 'key.pem')),
    cert: await readFile(path.join(base, 'cert.pem'))
  },
  async (req, res) => {
    const url = new URL(req.url, 'https://fixture.invalid');
    try {
      if (url.pathname === '/control/state') return json(res, { active: held.size, peak, requests });
      if (url.pathname === '/runtime/hold') {
        requests.push({ path: url.pathname, batch: url.searchParams.get('batch'), httpVersion: req.httpVersion });
        held.add(res);
        peak = Math.max(peak, held.size);
        res.once('close', () => held.delete(res));
        return;
      }
      if (url.pathname === '/runtime/echo') {
        requests.push({ path: url.pathname, httpVersion: req.httpVersion });
        return json(res, { code: 500, data: { value: url.searchParams.get('label') }, authorized: false });
      }
      if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
      const directory = path.join(base, 'dist');
      const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(directory + path.sep)) return res.writeHead(403).end();
      const bytes = await readFile(file);
      res.writeHead(200, {
        'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html',
        'cache-control': 'no-store'
      });
      res.end(bytes);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  }
);
server.on('session', session => {
  sessions.add(session);
  session.once('close', () => sessions.delete(session));
});
await new Promise(resolve => server.listen(9562, '127.0.0.1', resolve));
console.log(JSON.stringify({ url: 'https://127.0.0.1:9562' }));
await new Promise(resolve => {
  process.once('SIGTERM', resolve);
  process.once('SIGINT', resolve);
});
for (const session of sessions) session.destroy();
await new Promise(resolve => server.close(resolve));
await writeFile(path.join(base, 'network.json'), JSON.stringify({ active: held.size, peak, requests }, null, 2) + '\n');
