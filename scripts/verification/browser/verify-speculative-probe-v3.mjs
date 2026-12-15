import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, open, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';
import { runSpeculativeProbe } from './speculative-probe-page-v3.mjs';

assert.equal(process.version, 'v22.22.2');
assert.equal(process.platform, 'darwin');
const [output, mode, pidText, ...flags] = process.argv.slice(2);
assert.ok(flags.length <= 1 && flags.every(flag => /^--consume-after=(?:0|15000|40000)$/u.test(flag)));
const consumeAfterMs = flags.length ? Number(flags[0].split('=')[1]) : null;
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/speculative-[a-z0-9-]+$/u);
assert.ok(['no-store', 'revalidate'].includes(mode));
assert.match(pidText, /^[1-9]\d{0,6}$/u);
const command = execFileSync('/bin/ps', ['-p', pidText, '-o', 'comm='], { encoding: 'utf8' }).trim();
assert.ok(
  command.endsWith('/com.apple.WebKit.Networking'),
  'Only the identified WebKit Networking process can be sampled'
);
await mkdir(output);
const reporter = nativeIframeReporter(),
  requests = [],
  controls = [];
let phase = 'a',
  origin,
  timer,
  result,
  sampler,
  sampleDone,
  sampleLog;
let activeErrorBodies = 0;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  if (url.pathname === '/control/state')
    return res.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        foreignRequests: requests.filter(x => x.phase === 'b' && x.path === '/assets/a.js').length,
        completedErrors: requests.filter(x => x.status === 404 && x.bodyFinishedMs !== undefined).length,
        elapsedMs: performance.now()
      })
    );
  if (/^\/control\/[ab]$/u.test(url.pathname) && req.method === 'POST' && req.headers.origin === origin) {
    phase = url.pathname.endsWith('/b') ? 'b' : 'a';
    controls.push({ phase, elapsedMs: performance.now(), utc: new Date().toISOString() });
    if (phase === 'b') {
      sampleLog = await open(output + '/sample-command.log', 'wx');
      sampler = spawn('/usr/bin/sample', [pidText, '4', '1', '-file', output + '/sample-private.txt'], {
        stdio: ['ignore', sampleLog.fd, sampleLog.fd]
      });
      sampleDone = once(sampler, 'close');
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    return res.writeHead(204).end();
  }
  if (url.pathname === '/')
    return res
      .writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' })
      .end(
        `<!doctype html><title>Speculative cache isolated probe</title><script type="module">(${runSpeculativeProbe.toString()})(${JSON.stringify(consumeAfterMs)});</script>`
      );
  const id = randomUUID(),
    missing = phase === 'b' && url.pathname === '/assets/a.js';
  const row = { id, phase, path: url.pathname, status: missing ? 404 : 200, startedMs: performance.now() };
  requests.push(row);
  const cache = mode === 'no-store' ? 'no-store' : 'max-age=0, must-revalidate';
  if (url.pathname === '/frame.html')
    return res
      .writeHead(200, { 'content-type': 'text/html', 'cache-control': cache })
      .end(
        `<!doctype html><html><head><script type="module" src="/assets/${phase}.js"></script></head><body></body></html>`
      );
  if (missing) {
    // A bounded calibration body makes a pending speculative load observable. Not an SDK payload.
    res.writeHead(404, {
      'content-type': 'text/x-nds-' + id,
      'cache-control': 'no-store',
      'server-timing': 'nds;desc="' + id + '"',
      'content-length': 4 * 1024 * 1024
    });
    res.flushHeaders();
    activeErrorBodies++;
    let remaining = 128;
    const chunk = Buffer.alloc(32768, 32);
    const interval = setInterval(() => {
      if (res.destroyed) return;
      res.write(chunk);
      if (!--remaining) {
        clearInterval(interval);
        res.end();
      }
    }, 20);
    res.once('close', () => {
      clearInterval(interval);
      activeErrorBodies--;
      row.finishedMs = performance.now();
    });
    res.once('finish', () => {
      row.bodyFinishedMs = performance.now();
    });
    return;
  }
  if (/^\/assets\/[ab]\.js$/u.test(url.pathname))
    return res
      .writeHead(200, {
        'content-type': 'text/javascript',
        'cache-control': cache,
        'server-timing': 'nds;desc="' + id + '"'
      })
      .end(`window.loaded=${JSON.stringify(url.pathname.includes('/a.') ? 'a' : 'b')};`);
  row.status = 404;
  res.writeHead(404).end();
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Isolated speculative probe timeout')),
        consumeAfterMs === null ? 50000 : 90000
      );
    })
  ]);
  assert.deepEqual(result.seeds, ['a', 'a', 'a', 'a']);
  assert.equal(result.b, 'b');
  assert.equal(result.completed, true);
  if (result.stateAtB.foreignRequests > 0) {
    const errors = requests.filter(row => row.phase === 'b' && row.path === '/assets/a.js' && row.status === 404);
    assert.equal(errors.length, 1);
    const ids = result.resources.find(row => row.path === '/assets/a.js')?.requestIds;
    if (result.after === null) {
      assert.deepEqual(ids, [errors[0].id]);
      result.outcome = 'reused404';
    } else {
      assert.equal(result.after, 'a');
      const fresh = requests.filter(row => row.phase === 'a' && row.path === '/assets/a.js').at(-1);
      assert.ok(fresh.startedMs > errors[0].startedMs);
      assert.equal(fresh.status, 200);
      assert.deepEqual(ids, [fresh.id]);
      result.outcome = 'refetched200';
    }
    if (consumeAfterMs === null) assert.equal(result.outcome, 'reused404');
    else {
      assert.equal(result.beforeDelay.completedErrors, 1);
      const switched = controls.findLast(row => row.phase === 'a');
      result.measuredDelayMs = switched.elapsedMs - errors[0].bodyFinishedMs;
      assert.ok(result.measuredDelayMs >= consumeAfterMs - 10);
    }
  } else assert.equal(typeof result.skipReason, 'string');
  console.log(
    JSON.stringify({
      mode,
      foreignRequests: result.stateAtB.foreignRequests,
      after: result.after,
      outcome: result.outcome,
      measuredDelayMs: result.measuredDelayMs,
      skipReason: result.skipReason
    })
  );
} finally {
  clearTimeout(timer);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  if (sampleDone) await sampleDone;
  await sampleLog?.close();
  await writeFile(
    output + '/result.json',
    JSON.stringify(
      {
        mode,
        consumeAfterMs,
        origin,
        pid: Number(pidText),
        result,
        requests,
        controls,
        activeErrorBodies,
        serverClosed: !server.listening
      },
      null,
      2
    ) + '\n',
    { flag: 'wx' }
  );
}
