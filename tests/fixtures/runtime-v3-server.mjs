import http from 'node:http';

// Synthetic HTTP fixture. No real tokens, users, data sources or backend mutations.
export async function fixture() {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const body = [];
    for await (const chunk of req) body.push(chunk);
    requests.push({
      path: req.url,
      method: req.method,
      authorization: req.headers.authorization,
      headers: { ...req.headers },
      body: Buffer.concat(body).toString()
    });
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Fixture', 'true');
    if (req.url === '/redirect') {
      res.writeHead(307, { Location: '/sink' });
      res.end();
      return;
    }
    if (req.url === '/slow') await new Promise(resolve => setTimeout(resolve, 80));
    if (req.url === '/malformed') {
      res.end('{');
      return;
    }
    if (req.url === '/malformed-denied' || req.url === '/malformed-error') {
      res.writeHead(req.url === '/malformed-denied' ? 401 : 500).end('{');
      return;
    }
    if (req.url === '/created') res.statusCode = 201;
    if (req.url === '/empty') {
      res.writeHead(204).end();
      return;
    }
    if (req.url === '/denied') {
      res.writeHead(401).end('{"code":"EXPIRED","message":"fixture-only-secret"}');
      return;
    }
    if (req.url === '/forbidden') {
      res.writeHead(403).end('{"code":"EXPIRED"}');
      return;
    }
    if (req.url === '/http-error') {
      res.writeHead(500).end('{"detail":"fixture-only-secret"}');
      return;
    }
    res.end(
      JSON.stringify({
        code: 500,
        message: 'fixture-business',
        data: { rows: [{ id: 1 }], total: 1 },
        authenticated: !!req.headers.authorization
      })
    );
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    requests,
    baseURL: `http://127.0.0.1:${server.address().port}`,
    async close() {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  };
}
