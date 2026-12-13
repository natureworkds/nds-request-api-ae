import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { root, start, stop, waitReady } from './distribution/process.mjs';
const file = path.join(root, '.workbuddy/install-v3/session.json');
const state = JSON.parse(await readFile(file, 'utf8'));
assert.ok(state.phase === 'prepared' || state.phase === 'stopped', 'Unexpected session phase: ' + state.phase);
const requests = [];
const backend = http.createServer((req, res) => {
  if (req.url === '/fixture-stats') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ requests }));
    return;
  }
  const url = new URL(req.url, 'http://fixture.invalid');
  requests.push({ path: url.pathname, method: req.method });
  res.setHeader('Content-Type', 'application/json');
  if (!url.pathname.endsWith('/read')) {
    res.writeHead(404).end('{"error":"unknown-fixture-operation"}');
    return;
  }
  res.end(JSON.stringify({ value: url.pathname.split('/')[1] }));
});
await new Promise(resolve => backend.listen(state.backendPort, '127.0.0.1', resolve));
const children = [],
  logs = [];
try {
  for (const host of state.hosts) {
    const log = createWriteStream(path.join(host.logs, 'dev.txt'));
    logs.push(log);
    children.push(start(host.root, log));
  }
  await Promise.all(state.hosts.map((h, i) => waitReady(h.url, children[i])));
  state.server = { pid: process.pid, children: children.map(c => c.pid) };
  state.phase = 'serving';
  await writeFile(file, JSON.stringify(state, null, 2) + '\n');
  console.log(
    JSON.stringify({
      phase: state.phase,
      version: state.version,
      sha256: state.artifact.sha256,
      hosts: state.hosts.map(h => h.url),
      pid: process.pid
    })
  );
  await new Promise(resolve => {
    if (process.connected) {
      process.once('disconnect', resolve);
      process.on('message', message => {
        if (message === 'finish-install') resolve();
      });
    }
    process.once('SIGTERM', resolve);
    process.once('SIGINT', resolve);
  });
} finally {
  for (const child of children) await stop(child);
  for (const log of logs) log.end();
  backend.closeAllConnections();
  await new Promise(resolve => backend.close(resolve));
  await writeFile(path.join(state.directory, 'requests.json'), JSON.stringify(requests, null, 2) + '\n');
  if (process.connected) process.disconnect();
  state.phase = 'stopped';
  await writeFile(file, JSON.stringify(state, null, 2) + '\n');
}
