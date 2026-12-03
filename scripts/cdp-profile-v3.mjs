import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import WebSocket from 'ws';

export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export class CdpProfile {
  constructor(url) {
    assert.equal(new URL(url).hostname, '127.0.0.1');
    this.socket = new WebSocket(url, { maxPayload: 128 * 1024 * 1024 });
    this.pending = new Map();
    this.listeners = new Set();
    this.nextId = 0;
    this.ready = new Promise((resolve, reject) => {
      this.socket.once('open', resolve);
      this.socket.once('error', reject);
    });
    this.socket.on('message', raw => {
      const data = JSON.parse(String(raw));
      if (data.id) {
        const pending = this.pending.get(data.id);
        if (!pending) return;
        this.pending.delete(data.id);
        clearTimeout(pending.timer);
        if (data.error) pending.reject(new Error(JSON.stringify(data.error)));
        else pending.resolve(data.result);
      } else for (const listener of this.listeners) listener(data);
    });
    this.socket.on('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('CDP closed'));
      }
      this.pending.clear();
    });
  }
  async send(method, params = {}, sessionId) {
    await this.ready;
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('CDP timeout: ' + method));
      }, 90000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  async evaluate(session, expression) {
    const result = await this.send(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true },
      session
    );
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  }
  async clearAndMeasure(session) {
    await this.send('Runtime.discardConsoleEntries', {}, session);
    await this.send('Log.clear', {}, session);
    await this.evaluate(
      session,
      'performance.clearResourceTimings(); performance.clearMarks(); performance.clearMeasures(); true'
    );
    await this.send('HeapProfiler.collectGarbage', {}, session);
    return this.send('Runtime.getHeapUsage', {}, session);
  }
  async snapshot(session, base, name) {
    assert.match(name, /^[a-z0-9-]+$/u);
    const chunks = [];
    let size = 0;
    const onChunk = data => {
      if (data.sessionId !== session || data.method !== 'HeapProfiler.addHeapSnapshotChunk') return;
      size += Buffer.byteLength(data.params.chunk);
      // Bound transport retention even if the peer returns an unexpectedly large snapshot.
      if (size <= 64 * 1024 * 1024) chunks.push(data.params.chunk);
    };
    this.listeners.add(onChunk);
    try {
      await this.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }, session);
    } finally {
      this.listeners.delete(onChunk);
    }
    assert.ok(size <= 64 * 1024 * 1024, 'Snapshot exceeds local64MiB limit');
    const text = chunks.join('');
    assert.equal(Buffer.byteLength(text), size);
    await writeFile(path.join(base, name + '.heapsnapshot'), text, { flag: 'wx' });
    return { name, bytes: size, sha256: createHash('sha256').update(text).digest('hex') };
  }
  close() {
    this.socket.close();
  }
}

export async function launchProfileChrome(
  base,
  executable = process.platform === 'win32'
    ? path.join(process.env.PROGRAMFILES ?? 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
    : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  { tcpPortRandomization = 'default', netLogFile } = {}
) {
  assert.ok(['default', 'disabled'].includes(tcpPortRandomization));
  if (tcpPortRandomization !== 'default') assert.equal(process.platform, 'win32');
  if (netLogFile) assert.ok(path.resolve(netLogFile).startsWith(path.resolve(base) + path.sep));
  const profile = path.join(base, 'chrome-profile');
  await mkdir(profile);
  const chrome = spawn(
    executable,
    [
      '--headless=new',
      '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-extensions',
      ...(tcpPortRandomization === 'disabled' ? ['--disable-features=TcpPortRandomizationWin'] : []),
      ...(netLogFile ? ['--log-net-log=' + path.resolve(netLogFile)] : []),
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let stderr = '',
    spawnFailure;
  chrome.once('error', error => {
    spawnFailure = error;
  });
  chrome.stderr.on('data', chunk => {
    stderr = (stderr + chunk).slice(-65536);
  });
  const closed = new Promise(resolve => chrome.once('close', resolve));
  let client;
  const stop = async () => {
    if (netLogFile && client && chrome.exitCode === null) {
      await Promise.race([client.send('Browser.close').catch(() => {}), pause(1000)]);
      await Promise.race([closed, pause(4000)]);
    }
    client?.close();
    if (!spawnFailure && chrome.exitCode === null) {
      if (process.platform === 'win32') {
        // Only this run's owned PID/tree. Never terminate browsers by image name.
        const killed = spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], {
          windowsHide: true,
          timeout: 10000,
          stdio: 'ignore'
        });
        if (killed.status !== 0) chrome.kill('SIGKILL');
      } else chrome.kill('SIGTERM');
    }
    await closed;
    await writeFile(path.join(base, 'chrome.stderr.txt'), stderr);
  };
  try {
    let active;
    for (let i = 0; i < 200; i++) {
      if (spawnFailure) throw new Error('Configured browser executable could not start');
      if (chrome.exitCode !== null) throw new Error('Chrome exited before ready');
      try {
        active = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
        break;
      } catch {
        await pause(100);
      }
    }
    assert.ok(active, 'Chrome debugging port not ready');
    const [port, endpoint] = active.trim().split(/\r?\n/u);
    assert.match(port, /^\d+$/u);
    assert.ok(endpoint.startsWith('/devtools/browser/'));
    client = new CdpProfile('ws://127.0.0.1:' + port + endpoint);
    await client.ready;
    return { client, stop, version: await client.send('Browser.getVersion') };
  } catch (error) {
    await stop();
    throw error;
  }
}
