import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { createSafariSession, validateSafariEndpoint } from '../../scripts/verification/browser/safari-session-v3.mjs';

test('外部 Safari 驱动只接受显式回环 origin，不接受 URL 凭据或路由', () => {
  assert.equal(validateSafariEndpoint('http://127.0.0.1:9588/'), 'http://127.0.0.1:9588');
  for (const url of [
    'http://localhost:9588',
    'https://127.0.0.1:9588',
    'http://127.0.0.1',
    'http://127.0.0.1:9588/session',
    'http://127.0.0.1:9588?x=1',
    'http://127.0.0.1:9588#fragment',
    'http://name:secret@127.0.0.1:9588',
    'http://127.0.0.1:9588@external.test',
    ''
  ])
    assert.throws(() => validateSafariEndpoint(url));
});

async function fixture(run, rejectSession = false) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    requests.push({ method: req.method, url: req.url, body: text ? JSON.parse(text) : undefined });
    let value = null;
    if (req.url === '/status') value = { ready: true };
    if (req.url === '/session')
      value = rejectSession
        ? { error: 'session not created', message: 'synthetic refusal' }
        : { sessionId: 'owned-test-session', capabilities: { browserVersion: 'fixture' } };
    if (req.url.endsWith('/window/handles')) value = ['owned-window'];
    if (req.url.endsWith('/window/new')) value = { handle: 'owned-new-tab', type: 'tab' };
    if (req.url.endsWith('/execute/sync')) value = { readyState: 'complete', visibility: 'visible', frameCount: 1 };
    res.writeHead(rejectSession && req.url === '/session' ? 500 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ value }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port;
  try {
    await run({ endpoint, requests, server });
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

test('借用驱动只删除自己取得的会话，stop 幂等且外部服务仍可用', async () => {
  await fixture(async ({ endpoint, requests, server }) => {
    const session = await createSafariSession({ endpoint });
    assert.match(session.idHash, /^[a-f0-9]{64}$/u);
    assert.equal(session.capabilities.browserVersion, 'fixture');
    try {
      await assert.rejects(session.navigate('https://external.test'));
      await session.navigate('http://127.0.0.1:9560/rl30-naive.html');
      await assert.rejects(session.openTab('https://external.test'));
      await session.openTab('http://127.0.0.1:9560/rl30-antd.html');
      assert.deepEqual(await session.inspect(), {
        windows: 1,
        readyState: 'complete',
        visibility: 'visible',
        frameCount: 1
      });
    } finally {
      await session.stop();
    }
    await session.stop();
    assert.deepEqual(session.lifecycle, {
      created: true,
      deleted: true,
      driverStopped: false,
      driverOwnership: 'external'
    });
    assert.equal(server.listening, true);
    assert.equal((await fetch(endpoint + '/status')).status, 200);
    assert.equal(requests.filter(r => r.method === 'DELETE').length, 1);
    assert.equal(requests.filter(r => r.url.endsWith('/window/new')).length, 1);
    assert.deepEqual(requests.find(r => r.url.endsWith('/window')).body, { handle: 'owned-new-tab' });
    assert.ok(requests.filter(r => r.method === 'DELETE').every(r => r.url === '/session/owned-test-session'));
    assert.deepEqual(requests.find(r => r.url === '/session').body, {
      capabilities: { alwaysMatch: { browserName: 'safari' } }
    });
  });
});

test('外部驱动拒绝创建时保存预检诊断，不删除未知会话、不停止外部驱动', async () => {
  await fixture(async ({ endpoint, requests, server }) => {
    await assert.rejects(createSafariSession({ endpoint }), error => {
      assert.equal(error.safariSessionDiagnostics.lastCommand.route, '/session');
      assert.deepEqual(error.safariSessionDiagnostics.lastResponse, {
        status: 500,
        error: 'session not created',
        message: 'synthetic refusal'
      });
      assert.equal(error.safariSessionDiagnostics.commandTiming.requestLimitMs, 45000);
      assert.ok(error.safariSessionDiagnostics.commandTiming.elapsedMs >= 0);
      assert.deepEqual(error.safariSessionDiagnostics.lifecycle, {
        created: false,
        deleted: false,
        driverStopped: false,
        driverOwnership: 'external'
      });
      return /synthetic refusal/u.test(error.message);
    });
    assert.equal(
      requests.some(r => r.method === 'DELETE'),
      false
    );
    assert.equal(server.listening, true);
  }, true);
});
