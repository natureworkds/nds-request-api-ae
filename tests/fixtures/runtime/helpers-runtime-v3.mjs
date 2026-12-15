import http from 'node:http';
import { createNdsAPI } from '../../../ae/dist/client/index.js';
import { getState } from '../../../ae/dist/client/core/state.js';
import { deferred, until, session } from './recovery-runtime-v3.mjs';
export { deferred, until, session };

/** Real HTTP protocol fixture. In-memory ledger is NOT durable server acceptance. */
export async function withHelpers(run) {
  const requests = [],
    gates = new Map(),
    ledger = new Map(),
    instances = [];
  let executions = 0;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    const path = new URL(req.url, 'http://fixture.invalid').pathname;
    requests.push({ path, body, headers: { ...req.headers }, method: req.method });
    if (gates.has(path)) await gates.get(path).promise;
    res.setHeader('Content-Type', 'application/json');
    if (path === '/expired') {
      res.writeHead(409).end('{"code":"IDEMPOTENCY_KEY_EXPIRED"}');
      return;
    }
    if (path === '/progress') {
      res.writeHead(409).end('{"code":"IDEMPOTENCY_IN_PROGRESS"}');
      return;
    }
    if (path === '/error') {
      res.writeHead(409).end(JSON.stringify({ code: 'OTHER_CONFLICT', detail: { value: 1 } }));
      return;
    }
    if (path === '/write' || path === '/lost' || path === '/business' || path === '/refresh') {
      if (path === '/refresh' && req.headers.authorization === 'Bearer old-0') {
        res.writeHead(401).end('{"code":"EXPIRED"}');
        return;
      }
      const key = req.headers['idempotency-key'];
      if (!key) {
        res.writeHead(400).end('{"code":"IDEMPOTENCY_KEY_REQUIRED"}');
        return;
      }
      // Fixture has a single synthetic authenticated subject and one process.
      const scope = `${req.headers.authorization?.replace(/(?:old|new)-\d+/, 'session') ?? 'anonymous'}:${path}:${key}`;
      const previous = ledger.get(scope);
      if (previous && previous.body !== body) {
        res.writeHead(409).end('{"code":"IDEMPOTENCY_KEY_CONFLICT"}');
        return;
      }
      const value = previous?.value ?? { code: path === '/business' ? 500 : 0, data: { id: ++executions } };
      ledger.set(scope, { body, value });
      res.setHeader('Idempotency-Replayed', previous ? 'true' : 'false');
      res.setHeader('Idempotency-Expires-At', new Date(Date.now() + 60000).toISOString());
      if (path === '/lost' && !previous) {
        req.socket.destroy();
        return;
      }
      res.end(JSON.stringify(value));
      return;
    }
    res.end(JSON.stringify({ path, data: { value: 1 } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`,
    previous = globalThis.window;
  globalThis.window = { location: new URL(baseURL) };
  const create = async (config = {}) => {
    const instance = await createNdsAPI({
      origins: [{ tag: 'backend', baseURL, auth: 'none', concurrency: 4 }],
      ...config
    });
    instances.push(instance);
    return {
      instance,
      state: getState(instance),
      call: (path = '/read', options = {}) => instance.request(path, { origin: 'backend', ...options })
    };
  };
  try {
    return await run({
      create,
      baseURL,
      requests,
      gates,
      ledger,
      get executions() {
        return executions;
      }
    });
  } finally {
    for (const instance of instances) instance.destroy();
    for (const gate of gates.values()) gate.resolve();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}
