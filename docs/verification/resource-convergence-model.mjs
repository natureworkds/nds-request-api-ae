/** Verification model v1.0, 2026-11-04. Stdout is a JSON report; no AE imports or writes. */
import { reviewCoordinator } from './resource-convergence-coordinator.mjs';
import assert from 'node:assert/strict';

// Finite abstract models and protocol fixtures; no AE imports, network, or production implementation.
const report = { node: process.version, scope: 'bounded design models only; not AE/browser acceptance' };

// Round 1: SSE retained-state accounting, including all byte split boundaries.
function parseFixture(chunks, maxLine = 65536, maxData = 262144) {
  const decoder = new TextDecoder();
  let line = '',
    data = '',
    type = '',
    id = '',
    cr = false,
    peak = 0;
  const events = [];
  const measure = value => Buffer.byteLength(value);
  const account = () => {
    assert(measure(line) <= maxLine, 'line-size');
    assert(measure(data) <= maxData, 'event-data-size');
    peak = Math.max(peak, measure(line) + measure(data) + measure(type) + measure(id));
  };
  function finishLine() {
    if (line === '') {
      if (data !== '') events.push({ data: data.slice(0, -1), event: type || 'message', id });
      data = '';
      type = '';
    } else if (!line.startsWith(':')) {
      const colon = line.indexOf(':');
      const name = colon < 0 ? line : line.slice(0, colon);
      let value = colon < 0 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (name === 'data') data += value + '\n';
      else if (name === 'event') type = value;
      else if (name === 'id' && !value.includes('\0')) id = value;
    }
    line = '';
    account();
  }
  function feed(s) {
    for (const ch of s) {
      if (ch === '\n' && cr) {
        cr = false;
        continue;
      }
      cr = ch === '\r';
      if (ch === '\r' || ch === '\n') finishLine();
      else {
        line += ch;
        account();
      }
    }
  }
  for (const chunk of chunks) feed(decoder.decode(chunk, { stream: true }));
  feed(decoder.decode());
  return { events, peak };
}
const comments = Buffer.from(': ping\n'.repeat(40000) + 'data: ok\n\n');
const commentResult = parseFixture([comments]);
assert.deepEqual(
  commentResult.events.map(x => x.data),
  ['ok']
);
assert(commentResult.peak < 128);
assert(comments.byteLength > 262144, 'old whole-block accounting must see an oversized block');
const multi = Buffer.from(
  '\ufeff: ping\r\nignored: discard\rid: 7\nevent: update\r\ndata: 汉字\ndata: value\n\nid:\n\ndata: end\n\n'
);
const expected = parseFixture([multi]).events;
let fragmentCases = 0;
for (let i = 0; i <= multi.length; i++) {
  assert.deepEqual(parseFixture([multi.subarray(0, i), multi.subarray(i)]).events, expected);
  fragmentCases++;
}
assert.equal(expected[0].data, '汉字\nvalue');
assert.equal(expected[1].id, '');
assert.throws(() => parseFixture([Buffer.from(': ' + 'x'.repeat(65))], 64), /line-size/);
assert.throws(
  () => parseFixture([Buffer.from('data: ' + 'x'.repeat(40) + '\ndata: ' + 'x'.repeat(40) + '\n\n')], 64, 64),
  /event-data-size/
);
report.sse = {
  commentBytes: comments.length,
  events: 1,
  data: 'ok',
  retainedStatePeakBytes: commentResult.peak,
  fragmentCases,
  oversizedLineAndPayloadRejected: true
};

// Round 2: consumer/handle state model, one physical connection per handle.
function streamModel(events, mutant = false) {
  const s = { closed: false, consumer: ['active', 'active', 'unused'], sendFailures: 0 };
  for (const event of events) {
    const [kind, i] = event;
    if (kind === 'close' || kind === 'connection-fail') {
      s.closed = true;
      s.consumer = ['closed', 'closed', 'closed'];
    } else if (!s.closed && kind === 'send-full') {
      s.sendFailures++;
      if (mutant) s.closed = true;
    } else if (!s.closed && kind === 'subscribe' && s.consumer[2] === 'unused') s.consumer[2] = 'active';
    else if (!s.closed && kind === 'consumer-fail' && s.consumer[i] === 'active') {
      s.consumer[i] = 'failed';
      if (mutant || !s.consumer.includes('active')) s.closed = true;
    }
    // No operation implicitly revives a closed handle.
    if (s.closed) assert(!s.consumer.includes('active') || mutant, 'no-active-consumer-on-closed-handle');
  }
  return s;
}
assert.equal(streamModel([['consumer-fail', 0]]).closed, false);
assert.equal(streamModel([['send-full']]).closed, false);
assert.equal(streamModel([['consumer-fail', 0]], true).closed, true, 'old blanket close has a counterexample');
const streamEvents = [
  ['consumer-fail', 0],
  ['consumer-fail', 1],
  ['consumer-fail', 2],
  ['subscribe'],
  ['send-full'],
  ['connection-fail'],
  ['close'],
  ['late-data'],
  ['late-open']
];
let streamTraces = 0;
function enumerateStreams(prefix, depth) {
  const state = streamModel(prefix);
  if (prefix.some(x => x[0] === 'close' || x[0] === 'connection-fail')) assert(state.closed);
  if (!prefix.some(x => ['close', 'connection-fail'].includes(x[0])) && state.consumer.includes('active'))
    assert(!state.closed);
  streamTraces++;
  if (depth) for (const e of streamEvents) enumerateStreams([...prefix, e], depth - 1);
}
enumerateStreams([], 5);
report.stream = { traces: streamTraces, traceDepth: 5, blanketCloseMutationDetected: true };

report.coordinator = reviewCoordinator();

// Round 4: a retained slice must continue charging its entire retained backing owner.
const owners = new Map();
const owner = { byteLength: 64 };
function retain(o) {
  owners.set(o, (owners.get(o) ?? 0) + 1);
}
function release(o) {
  const n = owners.get(o);
  assert(n > 0);
  if (n === 1) owners.delete(o);
  else owners.set(o, n - 1);
}
const chargedBytes = () => [...owners.keys()].reduce((n, o) => n + o.byteLength, 0);
retain(owner);
retain(owner);
assert.equal(chargedBytes(), 64, 'shared backing owner charged once');
release(owner);
assert.equal(chargedBytes(), 64, 'one tiny remaining view still pins the owner');
release(owner);
assert.equal(chargedBytes(), 0);
report.backingStorage = {
  sharedOwnerChargedOnce: true,
  partialReleaseDoesNotUndercount: true,
  finalReleaseReturnsToZero: true
};

// Native cancellation boundary: an arbitrary host Promise can ignore AbortSignal.
const controller = new AbortController();
let finish,
  callbackSettled = false;
const callbackPromise = new Promise(resolve => {
  finish = resolve;
}).then(() => {
  callbackSettled = true;
});
controller.abort();
await Promise.resolve();
assert.equal(callbackSettled, false);
finish();
await callbackPromise;
report.cancellationBoundary = { abortedSignalDoesNotForcePromiseSettlement: true };

// Recovery decision table: a newer version known to have failed is not blindly replayed.
function recoveryDecision(requestVersion, currentVersion, state) {
  if (requestVersion > currentVersion) return 'invalid-version';
  if (state === 'failed') return 'cached-failure';
  if (state === 'running') return 'join-existing';
  if (requestVersion < currentVersion) return 'safe-replay-check-only';
  return 'new-work-admission-check';
}
assert.equal(recoveryDecision(0, 1, 'failed'), 'cached-failure');
assert.equal(recoveryDecision(0, 1, 'running'), 'join-existing');
assert.equal(recoveryDecision(0, 1, 'idle'), 'safe-replay-check-only');
assert.equal(recoveryDecision(1, 0, 'idle'), 'invalid-version');
report.versionDecisionTable = {
  oldFailureDoesNotReplayKnownFailedNewVersion: true,
  oldFailureDoesNotStartAnotherRefresh: true
};
console.log(JSON.stringify(report, null, 2));
