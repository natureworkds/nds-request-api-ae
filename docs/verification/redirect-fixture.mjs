import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Verification fixture only; Ky is the installed dependency, not the AE runtime.
const kyRoot = fileURLToPath(new URL('../../ae/node_modules/ky/distribution', import.meta.url));
const originsFile = process.argv[2];
if (!originsFile) throw new Error('Usage: node redirect-fixture.mjs <origins-output.json>');
const logs = [];
const origins = {};
const servers = [];
for (const name of ['a', 'b', 'c']) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, origins[name] ?? 'http://127.0.0.1');
    const cors = url.searchParams.get('cors') !== 'no';
    if (cors) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-API-Key, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, HEAD, OPTIONS');
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (url.pathname === '/__logs') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(logs));
      return;
    }
    if (url.pathname === '/__reset') {
      logs.length = 0;
      res.end('reset');
      return;
    }
    if (url.pathname.startsWith('/ky/')) {
      const filename = path.resolve(kyRoot, url.pathname.slice(4));
      if (!filename.startsWith(kyRoot + '/')) {
        res.writeHead(403).end();
        return;
      }
      try {
        res.setHeader('Content-Type', 'application/javascript');
        res.end(await readFile(filename));
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    if (url.pathname === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end(
        `<title>AE redirect fixture</title><main>Local synthetic redirect verification</main><script>window.fixture=${JSON.stringify(origins)}</script>`
      );
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    logs.push({
      server: name,
      path: url.pathname,
      caseId: url.searchParams.get('case'),
      method: req.method,
      apiKey: req.headers['x-api-key'] === 'fixture-key-only',
      bearer: req.headers.authorization === 'Bearer fixture-only',
      cookie: (req.headers.cookie || '').includes('fixture-cookie=fixture-only'),
      querySecret: url.searchParams.has('fixture-token'),
      bodyBytes: Buffer.byteLength(body),
      bodyMatches: body === '{"fixture":"body-only"}'
    });
    if (url.pathname === '/redirect') {
      res.writeHead(Number(url.searchParams.get('status') || 307), { Location: url.searchParams.get('to') || '/sink' });
      res.end('redirect fixture');
      return;
    }
    if (url.pathname === '/stream') {
      res.setHeader('Content-Type', 'text/event-stream');
      res.end('data: fixture\n\n');
      return;
    }
    if (url.pathname.endsWith('/spec.json')) {
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          openapi: '3.0.3',
          info: { title: 'fixture', version: '1' },
          paths: {},
          componentRef: './models.json'
        })
      );
      return;
    }
    if (url.pathname.endsWith('/models.json')) {
      res.setHeader('Content-Type', 'application/json');
      res.end('{"Model":{"type":"object"}}');
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end('{"fixture":"response-only"}');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  origins[name] = `http://127.0.0.1:${server.address().port}`;
  servers.push(server);
}
await writeFile(originsFile, JSON.stringify(origins));
console.log(JSON.stringify({ node: process.version, origins, scope: 'isolated loopback synthetic fixture only' }));
async function stop() {
  for (const s of servers) {
    s.closeAllConnections();
    await new Promise(resolve => s.close(resolve));
  }
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
