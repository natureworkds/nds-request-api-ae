import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { streamPressureFixture } from '../scripts/stream-profile-server-v3.mjs';

test('the default SSE fixture sends a ready comment over HTTP before any control request', async () => {
  const fixture = streamPressureFixture();
  const server = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    fixture.sse(req, res);
    res.flushHeaders();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch('http://127.0.0.1:' + server.address().port, { signal: AbortSignal.timeout(2000) });
    const reader = response.body.getReader();
    assert.equal(new TextDecoder().decode((await reader.read()).value), ': ready\n\n');
    assert.equal(fixture.counts.initialSseWrites, 1);
    await reader.cancel();
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('headers-only stays explicit, and exact one-byte budget probes do not receive a duplicate LF', () => {
  const negative = streamPressureFixture({ initialSseByte: false });
  const chunks = [];
  const response = { write: text => chunks.push(text), destroyed: false };
  negative.sse({ headers: {} }, response);
  assert.deepEqual(chunks, []);
  const normal = streamPressureFixture();
  normal.sse({ headers: { 'x-profile-case': 'a' } }, response);
  assert.deepEqual(chunks, ['\n']);
  normal.control(new URL('http://localhost/control/emit?mode=one-lf&scenario=a'), new Set([response]));
  assert.deepEqual(chunks, ['\n']);
  assert.equal(normal.counts.preSentLfAcknowledged, 1);
});
