import test from 'node:test';
import assert from 'node:assert/strict';
import { SseParser } from '../../ae/dist/client/streams/sse-parser.js';
import { StreamBudget } from '../../ae/dist/client/streams/resources.js';
const encode = text => new TextEncoder().encode(text);
function parser(options = {}) {
  const state = {
    config: { resources: { streams: { maxBufferedBytes: options.bytes ?? 100000 } } },
    streams: { bytes: 0 }
  };
  const events = [],
    cursors = [],
    retries = [];
  const budget = new StreamBudget(state, { phase: 'stream', transport: 'sse' });
  const p = new SseParser(
    budget,
    { maxLineBytes: options.line ?? 512, maxMessageBytes: options.message ?? 1024 },
    async frame => {
      events.push(frame.value);
    },
    id => cursors.push(id),
    ms => retries.push(ms)
  );
  return { p, state, events, cursors, retries };
}
test('SSE UTF-8/BOM/CRLF split at every byte, multiline data, comments and field semantics', async () => {
  const f = parser();
  const text =
    '\uFEFF: heartbeat\r\nid: 事件1\r\nevent: update\r\ndata: 你好\r\ndata: world\r\nretry: 12\r\n\r\n' +
    'id: invalid\0id\ndata: next\n\nid:\ndata: reset\n\nretry: 1x\nretry: 9007199254740992\n';
  for (const byte of encode(text)) await f.p.feed(Uint8Array.of(byte));
  assert.deepEqual(
    f.events.map(e => [e.id, e.event, e.rawData, e.data]),
    [
      ['事件1', 'update', '你好\nworld', '你好\nworld'],
      ['事件1', 'message', 'next', 'next'],
      ['', 'message', 'reset', 'reset']
    ]
  );
  assert.deepEqual(f.retries, [12]);
  assert.deepEqual(f.cursors, ['事件1', '事件1', '']);
  f.p.close();
  assert.equal(f.state.streams.bytes, 0);
});
test('SSE EOF does not dispatch incomplete data, empty data dispatches, malformed UTF-8 replaces', async () => {
  const f = parser();
  await f.p.feed(encode('id: cursor-only\n\ndata:\n\ndata: discarded'));
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].data, '');
  assert.deepEqual(f.cursors, ['cursor-only', 'cursor-only']);
  f.p.close();
  assert.equal(f.state.streams.bytes, 0);
  const g = parser();
  await g.p.feed(Uint8Array.from([...encode('data: '), 255, 10, 10]));
  assert.equal(g.events[0].data, '\uFFFD');
  g.p.close();
  assert.equal(g.state.streams.bytes, 0);
});
test('SSE complete comments/unknown fields do not accumulate into the event size', async () => {
  const f = parser({ line: 16, message: 16 });
  for (let i = 0; i < 1000; i++) await f.p.feed(encode(': heartbeat\nunknown: x\n'));
  assert.equal(f.state.streams.bytes, 0);
  await f.p.feed(encode('data: 12345678\ndata: 1234567\n\n'));
  assert.equal(f.events[0].data.length, 16);
  f.p.close();
  assert.equal(f.state.streams.bytes, 0);
});
test('SSE enforces split line/event limits and accounts the entire backing buffer', async () => {
  const f = parser({ line: 8, message: 16 });
  await f.p.feed(encode('data: 12'));
  await assert.rejects(f.p.feed(encode('3')), e => e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE');
  f.p.close();
  assert.equal(f.state.streams.bytes, 0);
  const g = parser({ line: 16, message: 16 });
  await g.p.feed(encode('data: 12345678\n'));
  await assert.rejects(g.p.feed(encode('data: 12345678\n')), e => e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE');
  g.p.close();
  assert.equal(g.state.streams.bytes, 0);
  const h = parser({ bytes: 32 });
  await assert.rejects(
    h.p.feed(new Uint8Array(128).subarray(0, 1)),
    e => e.errorCode === 'API_STREAM_BUFFER_OVERFLOW' && e.context.resource.attempted === 128
  );
  h.p.close();
  assert.equal(h.state.streams.bytes, 0);
});
test('SSE one chunk with many events yields bounded processing batches, no cumulative rate limit', async () => {
  const f = parser({ bytes: 50000 });
  let yields = 0;
  await f.p.feed(encode('data: x\n\n'.repeat(2000)), async () => {
    yields++;
  });
  assert.equal(f.events.length, 2000);
  assert.ok(yields > 0);
  f.p.close();
  assert.equal(f.state.streams.bytes, 0);
});

test('RL33 backing leases share only within one instance and charge equal-sized independent allocations', () => {
  const { state } = parser({ bytes: 128 });
  const first = new StreamBudget(state, {});
  const second = new StreamBudget(state, {});
  const peer = parser({ bytes: 64 }).state;
  const backing = new ArrayBuffer(64);
  const other = new ArrayBuffer(64);
  const a = first.retainBacking(backing);
  const b = second.retainBacking(backing);
  assert.equal(state.streams.bytes, 64);
  const c = first.retainBacking(other);
  assert.equal(state.streams.bytes, 128);
  const otherInstance = new StreamBudget(peer, {}).retainBacking(backing);
  assert.equal(peer.streams.bytes, 64);
  a();
  a();
  assert.equal(state.streams.bytes, 128);
  const excess = new ArrayBuffer(1);
  assert.throws(() => first.retainBacking(excess), { errorCode: 'API_STREAM_BUFFER_OVERFLOW' });
  b();
  assert.equal(state.streams.bytes, 64);
  const reuse = first.retainBacking(excess);
  assert.equal(state.streams.bytes, 65);
  reuse();
  c();
  assert.equal(state.streams.bytes, 0);
  assert.equal(peer.streams.bytes, 64);
  otherInstance();
  assert.equal(peer.streams.bytes, 0);
});
