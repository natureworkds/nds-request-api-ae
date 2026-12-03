import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import path from 'node:path';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
import { streamPressureFixture } from './stream-profile-server-v3.mjs';
import { nativeWsPressureCycle } from '../tests/fixtures/native-ws-pressure-driver-v3.mjs';
import { consumePrivateConnectLog } from './native-connect-errors-v3.mjs';
import { startNativeEtw } from './native-etw-session-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profileFile = path.resolve(process.argv[2]);
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const host = profile.loopbackHost ?? '127.0.0.1';
assert.ok(['127.0.0.1', '127.0.0.2', '::1'].includes(host));
const origin = `http://${host.includes(':') ? '[' + host + ']' : host}:9562`;
assert.ok(!profile.connectLog || host === '127.0.0.1', 'NetLog numeric extractor is IPv4-only');
assert.ok(['occupancy', 'receive', 'send', 'paused-send', 'combined', 'combined-drained'].includes(profile.mode));
assert.ok(['client', 'server'].includes(profile.closeOwner));
assert.ok(Number.isInteger(profile.cycles) && profile.cycles > 0 && profile.cycles <= 1000);
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(base);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const scripts = {};
for (const file of [
  'scripts/verify-native-ws-pressure-v3.mjs',
  'scripts/stream-profile-server-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/native-connect-errors-v3.mjs',
  'scripts/native-etw-session-v3.mjs',
  'tests/fixtures/native-ws-pressure-driver-v3.mjs'
])
  scripts[file] = hash(await readFile(path.join(root, file)));
const tickets = new Map();
const pressure = streamPressureFixture();
const counts = { accepted: 0, closed: 0, rejected: 0, peak: 0, tcp: 0, tcpErrors: 0, clientErrors: 0 };
const diagnostic = [];
const keep = row => {
  diagnostic.push(row);
  if (diagnostic.length > 32) diagnostic.shift();
};
const server = createServer(async (req, res) => {
  if (profile.httpClose) res.setHeader('connection', 'close');
  if (req.url === '/state') {
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ ...pressure.counts, activeWs: ws.clients.size }));
  }
  if (req.url !== '/ticket') return res.end('<html>Native transport diagnostic. No SDK.</html>');
  let text = '';
  for await (const bytes of req) {
    text += bytes;
    assert.ok(text.length <= 1024);
  }
  const ticket = randomUUID();
  tickets.set(ticket, JSON.parse(text).connectionId);
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ ticket }));
});
server.on('connection', socket => {
  counts.tcp++;
  socket.on('error', error => {
    counts.tcpErrors++;
    keep({ source: 'tcp', code: error.code });
  });
});
server.on('clientError', (error, socket) => {
  counts.clientErrors++;
  keep({ source: 'http-parser', code: error.code });
  socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
});
const ws = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost'),
    ticket = url.searchParams.get('ticket');
  if (!tickets.has(ticket) || tickets.get(ticket) !== url.searchParams.get('connectionId')) {
    counts.rejected++;
    return socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  }
  tickets.delete(ticket);
  ws.handleUpgrade(req, socket, head, client => ws.emit('connection', client));
});
ws.on('connection', client => {
  counts.accepted++;
  counts.peak = Math.max(counts.peak, ws.clients.size);
  client.once('close', () => counts.closed++);
  if (profile.closeOwner === 'client') pressure.socket(client);
  else {
    // Keep the existing pressure handler unchanged; consume only our separate close command.
    const emit = client.emit;
    client.emit = function (event, ...args) {
      if (event === 'message' && !args[1] && args[0].toString() === 'diagnostic-close') {
        client.close(1000);
        return true;
      }
      return emit.call(this, event, ...args);
    };
    pressure.socket(client);
  }
  client.on('message', (data, binary) => {
    if (!binary && data.toString() === 'pause')
      setTimeout(() => pressure.control(new URL('http://localhost/control/ws-resume'), new Set()), 50);
  });
});
let browser,
  result = { ok: true, cycles: 0, completed: 0 },
  serverStarted = false;
const netLogFile = profile.connectLog ? path.join(base, 'native-netlog.private.json') : undefined;
let connectLog;
let etw, etwSummary;
const startedAt = new Date().toISOString();
try {
  await new Promise(resolve => server.listen(9562, host, resolve));
  serverStarted = true;
  browser = await launchProfileChrome(base, profile.browser, {
    tcpPortRandomization: profile.tcpPortRandomization ?? 'default',
    netLogFile
  });
  const client = browser.client;
  const { targetId } = await client.send('Target.createTarget', { url: origin });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Runtime', 'Network']) await client.send(domain + '.enable', {}, sessionId);
  client.listeners.add(event => {
    if (event.sessionId !== sessionId) return;
    if (event.method === 'Network.webSocketFrameError')
      keep({
        source: 'browser',
        error: event.params.errorMessage.replace(/(?:https?|wss?):\/\/[^\s'"<>]+/gu, '<endpoint>')
      });
  });
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await client.evaluate(
      sessionId,
      `location.origin===${JSON.stringify(origin)} && typeof crypto.randomUUID==='function'`
    );
    if (ready) break;
    await pause(25);
  }
  assert.ok(ready);
  if (profile.traceEventTool) etw = await startNativeEtw(client, base, profile.traceEventTool, root);
  if (profile.etwRelisten) {
    assert.ok(etw, 'Listener tracing needs the owned ETW session');
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => server.listen(9562, host, resolve));
  }
  for (let i = 0; i < profile.cycles; i++) {
    const step = await client.evaluate(
      sessionId,
      '(' + nativeWsPressureCycle.toString() + ')(' + JSON.stringify(profile) + ')'
    );
    result.cycles++;
    result.completed += step.completed;
    result = { ...result, ok: step.ok, last: step };
    if (!step.ok) break;
    assert.equal(step.completed, 26);
    if (i % 25 === 0) console.log(JSON.stringify({ cycle: i + 1, ...counts }));
  }
} catch (error) {
  result = { ...result, ok: false, toolError: error.message };
} finally {
  result.beforeTeardown = { counts: { ...counts }, diagnostic: [...diagnostic] };
  if (etw) {
    const captured = await etw.stop();
    etwSummary = {
      sessionName: etw.ready.sessionName,
      processes: etw.processes,
      toolSha256: etw.toolSha256,
      selected: captured.selected,
      lost: captured.lost,
      stopped: captured.stopped,
      failure: captured.failure,
      file: 'etw-result.json'
    };
  }
  await browser?.stop();
  if (netLogFile) {
    try {
      connectLog = await consumePrivateConnectLog(netLogFile);
    } catch {
      connectLog = { failed: true, reason: 'Private NetLog could not be parsed or removed' };
    }
  }
  for (const client of ws.clients) client.terminate();
  await new Promise(resolve => ws.close(resolve));
  if (serverStarted) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  const record = {
    version: '1.0',
    startedAt,
    finishedAt: new Date().toISOString(),
    profile,
    browser: browser?.version,
    node: process.version,
    result,
    counts,
    pressure: pressure.counts,
    pendingTickets: tickets.size,
    connectLog,
    etw: etwSummary,
    activeWs: ws.clients.size,
    diagnostic,
    scripts,
    scope:
      'Native transport diagnostic without SDK; preserves failures and never substitutes for formal long-window acceptance'
  };
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(JSON.stringify({ mode: profile.mode, result, counts, diagnostic }));
process.exitCode = result.ok ? 0 : 1;
