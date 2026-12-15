import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNdsAPI, createOperationContext } from '../../../ae/dist/client/index.js';

const workerScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'idempotency-durable-worker-v3.mjs');

async function startWorker(stateDir, leaseTtlMs = 200) {
  const child = spawn(process.execPath, [workerScript, stateDir, String(leaseTtlMs)], {
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', chunk => (stderr += chunk.toString()));
  const info = await new Promise((resolve, reject) => {
    let buf = '';
    const onData = chunk => {
      buf += chunk.toString();
      const idx = buf.indexOf('\n');
      if (idx >= 0) {
        cleanup();
        resolve(JSON.parse(buf.slice(0, idx)));
      }
    };
    const onExit = code => {
      cleanup();
      reject(new Error(`Worker exited (${code}): ${stderr}`));
    };
    const cleanup = () => {
      child.stdout.off('data', onData);
      child.off('exit', onExit);
    };
    child.stdout.on('data', onData);
    child.once('exit', onExit);
  });
  return {
    child,
    port: info.port,
    pid: info.pid,
    baseURL: `http://127.0.0.1:${info.port}`,
    arm: async spec => {
      const res = await fetch(`http://127.0.0.1:${info.port}/_admin/arm`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(spec)
      });
      if (!res.ok) throw new Error('arm failed');
    },
    stop: async () => {
      if (child.exitCode === null) {
        child.kill('SIGTERM');
        await new Promise(resolve => child.once('exit', resolve));
      }
    }
  };
}

function startFailoverProxy(initialTarget) {
  let target = initialTarget;
  const server = http.createServer((req, res) => {
    const upstream = new URL(target.baseURL);
    const proxyReq = http.request(
      { hostname: upstream.hostname, port: upstream.port, path: req.url, method: req.method, headers: req.headers },
      proxyRes => {
        res.writeHead(proxyRes.statusCode ?? 500, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );
    proxyReq.on('error', () => req.socket.destroy());
    req.pipe(proxyReq);
  });
  return new Promise(resolve =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        baseURL: `http://127.0.0.1:${server.address().port}`,
        setTarget: next => (target = next),
        close: () =>
          new Promise(done => {
            server.closeAllConnections();
            server.close(done);
          })
      })
    )
  );
}

export function readEffects(stateDir) {
  try {
    return readFileSync(path.join(stateDir, 'effects.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(line => JSON.parse(line));
  } catch {
    return [];
  }
}

export const op = (instance, pathName = '/write', extra = {}) =>
  createOperationContext(instance, {
    operation: { origin: 'backend', method: 'POST', path: pathName },
    input: { json: { item: 'alpha' } },
    subject: 'user-a',
    target: 'orders',
    ...extra
  });

export const send = (call, ctx, pathName = '/write', options = {}) =>
  call(pathName, { method: 'POST', ...ctx.input, ...ctx.requestOptions, ...options });

export async function withDualWorkers(run, leaseTtlMs = 200) {
  const stateDir = mkdtempSync(path.join(os.tmpdir(), 'nds-e9-dual-'));
  const previousWindow = globalThis.window;
  const workers = [];
  const instances = [];
  let proxy;
  const spawnW = async () => {
    const w = await startWorker(stateDir, leaseTtlMs);
    workers.push(w);
    return w;
  };
  try {
    const a = await spawnW();
    const b = await spawnW();
    proxy = await startFailoverProxy(a);
    globalThis.window = { location: new URL(proxy.baseURL) };
    const createClient = async (baseURL, config = {}) => {
      const origin = { tag: 'backend', baseURL, concurrency: 4, ...(config.auth ? {} : { auth: 'none' }) };
      const instance = await createNdsAPI({
        origins: [origin],
        ...config
      });
      instances.push(instance);
      return { instance, call: (p = '/write', opts = {}) => instance.request(p, { origin: 'backend', ...opts }) };
    };
    return await run({ stateDir, a, b, proxy, spawnW, createClient, readEffects: () => readEffects(stateDir) });
  } finally {
    for (const i of instances) i.destroy();
    if (proxy) await proxy.close();
    await Promise.all(workers.map(w => w.stop()));
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    rmSync(stateDir, { recursive: true, force: true });
  }
}
