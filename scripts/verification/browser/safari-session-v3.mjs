import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { startOwnedBrowser } from './native-browser-process-v3.mjs';

// Own only this driver and the session it creates. Never quit the user's Safari app.
export function validateSafariNavigation(url) {
  if (url === 'about:blank') return;
  const parsed = new URL(url);
  assert.ok(
    parsed.protocol === 'http:' &&
      parsed.hostname === '127.0.0.1' &&
      parsed.port &&
      !parsed.username &&
      !parsed.password
  );
}

export function validateSafariEndpoint(endpoint) {
  const parsed = new URL(endpoint);
  assert.ok(
    parsed.protocol === 'http:' &&
      parsed.hostname === '127.0.0.1' &&
      parsed.port &&
      parsed.pathname === '/' &&
      !parsed.search &&
      !parsed.hash &&
      !parsed.username &&
      !parsed.password,
    'Safari driver endpoint must be an explicit loopback HTTP origin'
  );
  return parsed.origin;
}

export async function createSafariSession({ endpoint: externalEndpoint } = {}) {
  let endpoint, driver;
  if (externalEndpoint !== undefined) endpoint = validateSafariEndpoint(externalEndpoint);
  else {
    assert.equal(process.platform, 'darwin');
    const reservation = createServer();
    reservation.listen(0, '127.0.0.1');
    await once(reservation, 'listening');
    const port = reservation.address().port;
    await new Promise(resolve => reservation.close(resolve));
    driver = await startOwnedBrowser('/usr/bin/safaridriver', ['-p', String(port)], {
      stdio: ['ignore', 'pipe', 'pipe']
    });
    endpoint = 'http://127.0.0.1:' + port;
  }
  let output = '',
    lastStatus,
    lastCommand,
    lastResponse,
    commandTiming;
  for (const stream of driver ? [driver.child.stdout, driver.child.stderr] : [])
    stream.on('data', chunk => {
      output = (output + chunk).slice(-32768);
    });
  let sessionId,
    stopped = false;
  const lifecycle = {
    created: false,
    deleted: false,
    driverStopped: false,
    driverOwnership: driver ? 'owned' : 'external'
  };
  async function command(route, body, method = 'POST') {
    lastCommand = { method, route: sessionId ? route.replace(sessionId, '<session>') : route };
    // Safari itself returned a creation failure at ~30 s. Observe it instead of racing that deadline.
    const requestLimitMs = route === '/session' ? 45000 : 30000;
    const started = performance.now();
    lastResponse = undefined;
    try {
      const response = await fetch(endpoint + route, {
        method,
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(requestLimitMs),
        ...(body ? { body: JSON.stringify(body) } : {})
      });
      const result = await response.json();
      lastResponse = {
        status: response.status,
        error: result.value?.error,
        message: result.value?.message
      };
      assert.ok(response.ok, JSON.stringify(result));
      return result.value;
    } finally {
      commandTiming = { requestLimitMs, elapsedMs: Math.round(performance.now() - started) };
    }
  }
  async function stop() {
    if (stopped) return;
    stopped = true;
    try {
      if (sessionId) {
        await command('/session/' + sessionId, undefined, 'DELETE');
        lifecycle.deleted = true;
      }
    } finally {
      if (driver) {
        await driver.stop();
        lifecycle.driverStopped = true;
      }
    }
  }
  try {
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      try {
        const response = await fetch(endpoint + '/status', { signal: AbortSignal.timeout(1000) });
        lastStatus = await response.json();
        ready = response.ok;
      } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(ready, 'Safari driver unavailable');
    const session = await command('/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
    sessionId = session.sessionId;
    assert.ok(sessionId);
    lifecycle.created = true;
    const idHash = createHash('sha256').update(sessionId).digest('hex');
    return {
      idHash,
      capabilities: session.capabilities,
      lifecycle,
      async navigate(url) {
        validateSafariNavigation(url);
        await command('/session/' + sessionId + '/url', { url });
      },
      async openTab(url) {
        validateSafariNavigation(url);
        const tab = await command('/session/' + sessionId + '/window/new', { type: 'tab' });
        await command('/session/' + sessionId + '/window', { handle: tab.handle });
        await command('/session/' + sessionId + '/url', { url });
      },
      async inspect() {
        const handles = await command('/session/' + sessionId + '/window/handles', undefined, 'GET');
        const page = await command('/session/' + sessionId + '/execute/sync', {
          script:
            'return {readyState:document.readyState,visibility:document.visibilityState,frameCount:frames.length};',
          args: []
        });
        return { windows: handles.length, ...page };
      },
      stop
    };
  } catch (error) {
    await stop();
    error.safariSessionDiagnostics = {
      lastStatus,
      lastCommand,
      lastResponse,
      commandTiming,
      lifecycle,
      output: output.replace(/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/giu, '<session-id>')
    };
    throw error;
  }
}
