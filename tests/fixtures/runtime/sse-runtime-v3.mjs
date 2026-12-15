import http from 'node:http';
import { createNdsAPI } from '../../../ae/dist/client/core.js';
import { getState } from '../../../ae/dist/client/core/state.js';
export { until, deferred } from './recovery-runtime-v3.mjs';

/** Real Node loopback requests; the explicit window shim is not browser/SSR acceptance. */
export async function withSse(run) {
  const requests = [],
    responses = [],
    instances = [];
  let handler;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const item = { path: req.url, method: req.method, headers: req.headers, body: Buffer.concat(chunks).toString() };
    requests.push(item);
    responses.push(res);
    if (handler && handler(req, res, item) !== false) return;
    if (req.url === '/204') {
      res.writeHead(204).end();
      return;
    }
    if (req.url === '/redirect') {
      res.writeHead(307, { Location: '/feed' }).end();
      return;
    }
    if (req.url === '/bad') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
      return;
    }
    if (req.url === '/401') {
      res.writeHead(401, { 'Content-Type': 'application/json' }).end('{"code":"EXPIRED"}');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' });
    res.flushHeaders();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const previous = globalThis.window;
  globalThis.window = { location: new URL(baseURL) };
  const create = async (config = {}) => {
    const instance = await createNdsAPI({ origins: [{ tag: 'a', baseURL, auth: 'none', concurrency: 1 }], ...config });
    instances.push(instance);
    return { instance, state: getState(instance) };
  };
  try {
    return await run({
      create,
      baseURL,
      requests,
      responses,
      handle(fn) {
        handler = fn;
      }
    });
  } finally {
    for (const instance of instances) instance.destroy();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}
