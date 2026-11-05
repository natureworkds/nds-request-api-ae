/** Verification model v1.0, 2026-11-04. Finite design exploration, not AE runtime. */
import assert from 'node:assert/strict';
export function reviewCoordinator() {
  // Round 3: bounded coordinator model. Completion means the callback Promise actually settled.
  const C = 2,
    W = 1,
    R = 2;
  const initial = () => ({
    closed: false,
    host: [
      { epoch: 0, version: 0 },
      { epoch: 0, version: 0 },
      { epoch: 0, version: 0 }
    ],
    memo: [],
    jobs: [],
    calls: [null, null],
    starts: []
  });
  const copy = s => structuredClone(s);
  const key = (c, e, v) => `${c}/${e}/${v}`;
  function transition(state, action, mutant = '') {
    const s = copy(state),
      [kind, a, b] = action;
    if (kind === 'begin') {
      if (s.closed || s.calls[b] !== null) return null;
      const h = s.host[a];
      if (h.version > 1) return null;
      let m = s.memo.find(x => x.context === a && x.epoch === h.epoch);
      if (m?.attempted === h.version) {
        const j = s.jobs.find(x => x.context === a && x.epoch === h.epoch && x.version === h.version && x.valid);
        if (!j) return null;
        s.calls[b] = key(a, h.epoch, h.version);
        return s;
      }
      const charged =
        mutant === 'release-on-timeout'
          ? s.jobs.filter(x => x.valid).length
          : mutant === 'release-on-last-cancel'
            ? s.jobs.filter(x => s.calls.includes(key(x.context, x.epoch, x.version))).length
            : s.jobs.length;
      if (charged >= W) return null;
      if (!m && s.memo.length >= C) return null;
      if (!m) {
        m = { context: a, epoch: h.epoch, attempted: -1 };
        s.memo.push(m);
      }
      m.attempted = h.version;
      s.jobs.push({ context: a, epoch: h.epoch, version: h.version, valid: true });
      s.calls[b] = key(a, h.epoch, h.version);
      s.starts.push(key(a, h.epoch, h.version));
    } else if (kind === 'cancel') {
      if (s.calls[a] === null) return null;
      s.calls[a] = null;
    } else if (kind === 'timeout' || kind === 'settle-ok' || kind === 'settle-fail') {
      const j = s.jobs[a];
      if (!j) return null;
      const k = key(j.context, j.epoch, j.version),
        h = s.host[j.context];
      if (kind === 'timeout') {
        if (!j.valid) return null;
        j.valid = false;
      } else {
        if (kind === 'settle-ok' && j.valid && !s.closed && h.epoch === j.epoch && h.version === j.version) h.version++;
        s.jobs.splice(a, 1);
      }
      s.calls = s.calls.map(x => (x === k ? null : x));
    } else if (kind === 'publish') {
      const h = s.host[a];
      if (h.version >= 1) return null;
      h.version++;
      for (const j of s.jobs)
        if (j.context === a) {
          j.valid = false;
          const k = key(j.context, j.epoch, j.version);
          s.calls = s.calls.map(x => (x === k ? null : x));
        }
    } else if (kind === 'epoch') {
      const h = s.host[a];
      if (h.epoch >= 1) return null;
      h.epoch++;
      h.version = 0;
      s.memo = s.memo.filter(x => x.context !== a);
      for (const j of s.jobs)
        if (j.context === a) {
          j.valid = false;
          const k = key(j.context, j.epoch, j.version);
          s.calls = s.calls.map(x => (x === k ? null : x));
        }
    } else if (kind === 'destroy') {
      if (s.closed) return null;
      s.closed = true;
      s.calls = [null, null];
      s.memo = [];
      for (const j of s.jobs) j.valid = false;
    }
    return s;
  }
  function invariant(s) {
    assert(s.jobs.length <= W, 'unsettled callback capacity exceeded');
    assert(s.memo.length <= C, 'context record capacity exceeded');
    assert(s.calls.filter(x => x !== null).length <= R);
    assert(new Set(s.starts).size === s.starts.length, 'same context/epoch/version refreshed twice');
    if (s.closed) assert(s.calls.every(x => x === null) && s.jobs.every(x => !x.valid));
  }
  const actions = [];
  for (let c = 0; c < 3; c++) {
    for (let caller = 0; caller < 2; caller++) actions.push(['begin', c, caller]);
    actions.push(['epoch', c], ['publish', c]);
  }
  for (let caller = 0; caller < 2; caller++) actions.push(['cancel', caller]);
  actions.push(['timeout', 0], ['settle-ok', 0], ['settle-fail', 0], ['destroy']);
  let frontier = [{ state: initial(), depth: 0 }],
    cursor = 0,
    transitions = 0;
  const visited = new Set([JSON.stringify(initial())]);
  while (cursor < frontier.length) {
    const { state, depth } = frontier[cursor++];
    invariant(state);
    if (depth === 8) continue;
    for (const action of actions) {
      const next = transition(state, action);
      if (!next) continue;
      transitions++;
      invariant(next);
      const signature = JSON.stringify(next);
      if (!visited.has(signature)) {
        visited.add(signature);
        frontier.push({ state: next, depth: depth + 1 });
      }
    }
  }
  function witness(actions, mutant) {
    let s = initial();
    for (const action of actions) {
      s = transition(s, action, mutant);
      assert(s);
    }
    return s;
  }
  assert.throws(
    () =>
      invariant(
        witness(
          [
            ['begin', 0, 0],
            ['cancel', 0],
            ['begin', 1, 1]
          ],
          'release-on-last-cancel'
        )
      ),
    /capacity/
  );
  assert.throws(
    () =>
      invariant(
        witness(
          [
            ['begin', 0, 0],
            ['timeout', 0],
            ['begin', 1, 1]
          ],
          'release-on-timeout'
        )
      ),
    /capacity/
  );
  const late = witness(
    [
      ['begin', 0, 0],
      ['timeout', 0],
      ['settle-ok', 0]
    ],
    ''
  );
  assert.equal(late.host[0].version, 0, 'late completion may not publish');
  const failed = witness(
    [
      ['begin', 0, 0],
      ['settle-fail', 0]
    ],
    ''
  );
  assert.equal(transition(failed, ['begin', 0, 1]), null, 'failed-version record prevents automatic refresh restart');
  const evicted = copy(failed);
  evicted.memo = [];
  assert.throws(
    () => invariant(transition(evicted, ['begin', 0, 1])),
    /refreshed twice/,
    'dropping a failure record changes the at-most-once contract'
  );
  return {
    limits: { contexts: C, unsettledJobs: W, callers: R },
    depth: 8,
    states: visited.size,
    transitions,
    earlyCancelReleaseMutationDetected: true,
    timeoutReleaseMutationDetected: true,
    failedRecordEvictionMutationDetected: true,
    latePublishBlocked: true
  };
}
