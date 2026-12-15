import assert from 'node:assert/strict';
import http from 'node:http';
import { createNdsAPI } from '../../../ae/dist/client/index.js';
import { createBearerAuthProvider } from '../../../ae/dist/client/auth.js';
import { getState } from '../../../ae/dist/client/core/state.js';
export const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
export async function until(check) {
  const deadline = performance.now() + 4000;
  while (!check()) {
    assert.ok(performance.now() < deadline, 'bounded fixture condition timed out');
    await new Promise(resolve => setTimeout(resolve, 2));
  }
}
export function session(id = 'fixture-session', sessionEpoch = 'epoch-1') {
  let value = { token: 'old-0', context: { id, sessionEpoch, credentialVersion: 0 } };
  const listeners = new Set();
  const provider = createBearerAuthProvider({
    readSnapshot: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  });
  return {
    provider,
    listeners,
    get value() {
      return value;
    },
    set(next) {
      value = next;
      for (const listener of [...listeners]) listener();
    },
    publish() {
      const v = value.context.credentialVersion + 1;
      this.set({ token: 'new-' + v, context: { ...value.context, credentialVersion: v } });
    }
  };
}
export const expiredPolicy = ({ status, body }) =>
  status === 401 && body?.code === 'EXPIRED' ? { kind: 'auth', reason: 'expired' } : { kind: 'pass' };
/** Real loopback HTTP only, with explicit Node location shim; not browser/SSR acceptance. */
export async function withRecovery(run) {
  const requests = [],
    gates = new Map(),
    instances = [];
  let writes = 0;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const path = new URL(req.url, 'http://fixture.invalid').pathname;
    const acceptedToken =
      req.headers.authorization?.startsWith('Bearer new-') ||
      new URL(req.url, 'http://fixture.invalid').searchParams.get('key')?.startsWith('new-');
    const accepted = acceptedToken && !(path === '/v1expired' && req.headers.authorization === 'Bearer new-1');
    requests.push({
      path,
      method: req.method,
      headers: { ...req.headers },
      body: Buffer.concat(chunks).toString(),
      accepted: !!accepted
    });
    if (gates.has(path)) await gates.get(path).promise;
    res.setHeader('Content-Type', 'application/json');
    if (path === '/forbidden') {
      res.writeHead(403).end('{"code":"EXPIRED"}');
      return;
    }
    if (path === '/unknown') {
      res.writeHead(401).end('{"code":"UNKNOWN"}');
      return;
    }
    if (path === '/business-expired') {
      res.end('{"code":"EXPIRED"}');
      return;
    }
    if (!accepted || path === '/always') {
      res.writeHead(401).end(JSON.stringify({ code: 'EXPIRED', path }));
      return;
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) writes++;
    if (path === '/network-on-replay') {
      req.socket.destroy();
      return;
    }
    res.end(JSON.stringify({ ok: true, path, writes }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const previous = globalThis.window;
  globalThis.window = { location: new URL(baseURL) };
  const create = async (store, recovery, config = {}) => {
    const instance = await createNdsAPI({
      origins: [
        { tag: 'a', baseURL, concurrency: 1 },
        { tag: 'b', baseURL, concurrency: 1 }
      ],
      auth: {
        provider: store.provider,
        inheritOrigins: ['a', 'b'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery
      },
      responsePolicies: { default: expiredPolicy },
      ...config
    });
    instances.push(instance);
    return {
      instance,
      state: getState(instance),
      call: (path = '/read', options = {}) => instance.request(path, { origin: 'a', ...options })
    };
  };
  try {
    return await run({
      create,
      baseURL,
      requests,
      gates,
      get writes() {
        return writes;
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
