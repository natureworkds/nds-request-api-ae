import assert from 'node:assert/strict';
import path from 'node:path';
import { findHeapCandidates, heapMapContains, heapProperty, loadHeap } from './heap-graph-v3.mjs';

// All IDs must come from the same HeapProfiler session. Only structural labels leave the raw directory.
export async function analyzeFailureHeap(directory, capture) {
  const stages = ['held', 'released', 'destroyed'];
  assert.deepEqual(capture.snapshots.map(item => item.name), stages);
  const graphs = [];
  for (const { name, bytes, sha256 } of capture.snapshots) {
    const heap = await loadHeap(path.join(directory, name + '.heapsnapshot'));
    assert.equal(heap.sha256, sha256);
    assert.equal(heap.bytes, bytes);
    graphs.push(heap.graph);
  }
  const [held, released, destroyed] = graphs;
  const hits = findHeapCandidates(held, {
    state: ['recoveryTasks', 'disposables', 'streams', 'operationContexts'],
    record: ['key', 'source', 'snapshot', 'highWater', 'valid'],
    caller: ['rl44ObservedCaller', 'callerStack'],
    host: ['rl44ObservedHost', 'hostStack']
  });
  const pairs = [];
  for (const state of hits.state) {
    const map = heapProperty(held, state.node.id, 'recovery');
    for (const record of hits.record) {
      if (heapMapContains(held, map, record.node.id)) pairs.push({ state, map, record });
    }
  }
  assert.equal(pairs.length, 1);
  const { state, map, record } = pairs[0];
  const decision = heapProperty(held, record.node.id, 'failure');
  assert.equal(heapProperty(released, state.node.id, 'recovery').id, map.id);
  assert.ok(heapMapContains(released, map, record.node.id));
  assert.equal(heapProperty(released, record.node.id, 'failure').id, decision.id);
  assert.ok(!destroyed.ids.has(record.node.id) && !destroyed.ids.has(decision.id));

  const witnesses = hits.caller.filter(hit => hit.path?.at(-2)?.via?.name === 'rl44Hold');
  const withHost = new Set(hits.host.map(hit => hit.node.id));
  const tracked = new Set();
  const samples = witnesses.map(hit => {
    const slot = Number(hit.path.at(-1).via.name);
    const caller = heapProperty(held, hit.node.id, 'rl44ObservedCaller');
    const response = heapProperty(held, caller.id, 'response');
    const callerStack = heapProperty(held, hit.node.id, 'callerStack');
    assert.match(callerStack.type, /string/u);
    const ids = {
      witness: hit.node.id, caller: caller.id, callerStack: callerStack.id,
      response: response.id, body: heapProperty(held, response.id, 'body').id
    };
    if (withHost.has(hit.node.id)) {
      const host = heapProperty(held, hit.node.id, 'rl44ObservedHost');
      const stack = heapProperty(held, hit.node.id, 'hostStack');
      assert.equal(host.name, 'Error');
      assert.match(stack.type, /string/u);
      ids.refreshError = host.id;
      ids.refreshStack = stack.id;
    }
    for (const [role, id] of Object.entries(ids)) {
      assert.ok(!tracked.has(id), 'Duplicate positive object ID ' + id);
      tracked.add(id);
      for (const graph of [released, destroyed]) {
        assert.ok(!graph.ids.has(id), 'Retained slot ' + slot + ' ' + role + ' ID ' + id);
      }
    }
    return { slot, ids };
  }).sort((a, b) => a.slot - b.slot);
  assert.deepEqual(samples.map(s => s.slot), Array.from({ length: 13 }, (_, i) => i));
  assert.deepEqual(samples.map(s => 'refreshError' in s.ids), samples.map(s => s.slot < 12));
  const pathTo = (graph, id) => graph.path(graph.ids.get(id)).map(step => ({
    id: step.node.id, via: step.via?.name ?? null, type: step.node.type
  }));
  return {
    snapshots: capture.snapshots, samples, distinctPositiveIds: tracked.size,
    presentAfterRelease: 0, presentAfterDestroy: 0,
    liveStateId: state.node.id, recoveryMapId: map.id, recordId: record.node.id, decisionId: decision.id,
    releasedDecisionPath: pathTo(released, decision.id),
    firstBodyPath: pathTo(held, samples[0].ids.body),
    firstRefreshStackPath: pathTo(held, samples[0].ids.refreshStack)
  };
}
