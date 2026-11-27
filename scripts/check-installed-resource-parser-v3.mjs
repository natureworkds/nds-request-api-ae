import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditMatrixHost, alpha11, alpha12 } from './resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
assert.ok(process.argv[3] === undefined || ['alpha.11', 'alpha.12'].includes(process.argv[3]));
const { archive, installed } = await auditMatrixHost(
  process.argv[2],
  process.argv[3] === 'alpha.12' ? alpha12 : process.argv[3] ? alpha11 : undefined
);
const moduleUrl = name => pathToFileURL(path.join(installed, 'dist/client/streams', name + '.js')).href;
const { SseParser } = await import(moduleUrl('sse-parser'));
const { StreamBudget, StreamFrame } = await import(moduleUrl('resources'));
const encode = s => new TextEncoder().encode(s);
function harness(notify = () => {}, limit = 32 * 1024 * 1024) {
  const state = { config: { resources: { streams: { maxBufferedBytes: limit } } }, streams: { bytes: 0 } };
  const budget = new StreamBudget(state, { phase: 'stream', transport: 'sse' });
  const parser = new SseParser(
    budget,
    { maxLineBytes: 65536, maxMessageBytes: 262144 },
    frame => notify(frame.value),
    () => {},
    () => {}
  );
  function close() {
    parser.close();
    assert.equal(state.streams.bytes, 0);
  }
  return { parser, budget, state, close };
}

const events = [];
let h = harness(value => events.push(value.data));
for (const b of encode('data: 中文🌿\r\n\r\n')) await h.parser.feed(Uint8Array.of(b));
assert.deepEqual(events, ['中文🌿']);
h.close();

const payloads = Array.from({ length: 100 }, (_, i) => String(i).padEnd(128, 'x'));
let resume, onFirst;
const gate = new Promise(r => {
    resume = r;
  }),
  first = new Promise(r => {
    onFirst = r;
  });
const batch = [];
h = harness(async v => {
  batch.push(v.data);
  if (batch.length === 1) {
    onFirst();
    await gate;
  }
});
const feed = h.parser.feed(encode(payloads.map(x => 'data: ' + x + '\n\n').join('')));
await first;
assert.equal(batch.length, 1);
resume();
await feed;
assert.deepEqual(batch, payloads);
h.close();

const tooLarge = e => e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE' && e.context.resource.gapPossible === true;
h = harness(() => assert.fail('Oversized event was delivered'));
const dataBytes = 262145;
for (let i = 0; i < 20; i++) {
  const length = i === 19 ? dataBytes - 19 * 13000 - 19 : 13000;
  const delivery = h.parser.feed(encode('data: ' + 'a'.repeat(length) + '\n'));
  if (i === 19) await assert.rejects(delivery, tooLarge);
  else await delivery;
}
h.close();
const prefixes = [':', 'unknown:', 'id:', 'retry:', ''];
for (const prefix of prefixes) {
  h = harness();
  await h.parser.feed(encode(prefix + 'a'.repeat(65536 - prefix.length)));
  await assert.rejects(h.parser.feed(encode('b')), tooLarge);
  h.close();
}
const heartbeats = [];
h = harness(v => heartbeats.push(v.data));
const comments = encode(':ping!\n'.repeat(40000));
assert.equal(comments.length, 280000);
await h.parser.feed(comments);
assert.equal(h.state.streams.bytes, 0);
await h.parser.feed(encode('data: ok\n\n'));
assert.deepEqual(heartbeats, ['ok']);
h.close();

const latest = [];
h = harness(v => latest.push(v));
let maxAfterFieldSet = 0;
for (let i = 0; i < 10000; i++) {
  const token = String(i).padStart(4, '0');
  await h.parser.feed(encode('id: ' + token + '\nevent: e' + token + '\nretry: ' + i + '\nunknown: ' + token + '\n'));
  maxAfterFieldSet = Math.max(maxAfterFieldSet, h.state.streams.bytes);
  assert.equal(h.state.streams.bytes, 9);
}
await h.parser.feed(encode('data: ok\n\n'));
assert.equal(latest[0].id, '9999');
assert.equal(latest[0].event, 'e9999');
await assert.rejects(h.parser.feed(encode('x'.repeat(65537))), tooLarge);
h.close();

const backing = new Uint8Array(64),
  views = [backing.subarray(0, 1), backing.subarray(1, 2)];
h = harness(() => {}, 64);
const frame = new StreamFrame(views, 2, h.budget.take(backing.byteLength));
frame.retain();
frame.drop();
const afterOne = h.state.streams.bytes;
assert.equal(afterOne, 64);
frame.drop();
assert.equal(h.state.streams.bytes, 0);
await assert.rejects(
  h.parser.feed(views[0]),
  e =>
    e.errorCode === 'API_STREAM_BUFFER_OVERFLOW' &&
    e.context.resource.current === 64 &&
    e.context.resource.attempted === 1
);
h.close();

console.log(
  JSON.stringify({
    candidate: archive.version,
    sha256: archive.sha256,
    modules: Object.keys(archive.hashes).length,
    componentOnly: true,
    utf8: events,
    orderedEvents: batch.length,
    bytesPerEvent: 128,
    oversize: { chunks: 20, dataBytes },
    oversizedLines: prefixes.length,
    lineBytes: 65537,
    heartbeatBytes: comments.length,
    delivered: heartbeats,
    replacements: 10000,
    maxAfterFieldSet,
    latestId: latest[0].id,
    sharedFrame: { views: [1, 1], backing: 64, afterOne, afterLast: 0, copyAttemptedAtLimit: 1 }
  })
);
