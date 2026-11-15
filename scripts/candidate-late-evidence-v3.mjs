import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, findHeapCandidates } from './heap-graph-v3.mjs';

const fields = {
  state: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
  queue: ['active', 'waiting', 'concurrency', 'maxWait'],
  call: ['signal', 'context', 'elapsed', 'sent'],
  task: ['promise', 'invalidate', 'current', 'retain', 'contextReadBlocked', 'retainInvalidContext'],
  record: ['key', 'source', 'snapshot', 'highWater', 'valid']
};

export async function candidateLate(profileFile, { root, version, sha256, criticalHashes }) {
  const json = async file => JSON.parse(await readFile(file, 'utf8'));
  const digest = async file =>
    createHash('sha256')
      .update(await readFile(file))
      .digest('hex');

  const profile = await json(path.join(root, profileFile)),
    base = path.join(root, profile.output);
  const prepare = await json(path.join(base, 'prepare.json')),
    capture = await json(path.join(base, 'capture.json'));
  assert.equal(prepare.sha256, sha256);
  assert.equal(prepare.candidate.version, version);
  assert.deepEqual(prepare.candidate.criticalHashes, criticalHashes);
  assert.equal(prepare.node, 'v22.22.2');
  assert.ok(prepare.logs.every(log => log.exitCode === 0));
  assert.ok(capture.completed && capture.stopped);
  const graphs = [],
    phases = [];
  for (const meta of capture.captures) {
    const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
    assert.equal(input.sha256, meta.sha256);
    graphs.push(input.graph);
    const hits = findHeapCandidates(input.graph, fields);
    for (const list of Object.values(hits)) assert.ok(list.every(hit => hit.path && !hit.viaAllocationSite));
    phases.push({ ...meta, hits });
  }
  assert.deepEqual(
    phases.map(p => p.name),
    profile.phases
  );
  assert.deepEqual(
    phases.map(p => Object.values(p.hits).map(list => list.length)),
    [
      [0, 0, 0, 0, 0],
      [1, 1, 1, 0, 0],
      [1, 1, 1, 0, 0],
      [1, 1, 0, 0, 0],
      [1, 1, 1, 0, 0],
      [1, 1, 1, 0, 0],
      [1, 1, 0, 0, 0],
      [1, 1, 0, 0, 0],
      [1, 1, 0, 0, 0],
      [0, 0, 0, 0, 0]
    ]
  );
  for (const kind of ['state', 'queue'])
    for (const phase of phases.slice(2, 9)) assert.equal(phase.hits[kind][0].node.id, phases[1].hits[kind][0].node.id);
  for (const [from, held, gone] of [
    [1, 2, 3],
    [4, 5, 6]
  ]) {
    const id = phases[from].hits.call[0].node.id;
    assert.equal(phases[held].hits.call[0].node.id, id);
    for (const g of graphs.slice(gone)) assert.ok(!g.ids.has(id));
  }
  for (const kind of ['state', 'queue']) assert.ok(!graphs[9].ids.has(phases[1].hits[kind][0].node.id));
  assert.ok(
    phases.every(
      p => p.probe.delivered === 0 && p.probe.policyCalls === 0 && p.probe.policyBodies === 0 && p.probe.refreshes === 0
    )
  );
  assert.deepEqual(
    phases.map(p => p.probe.headersSeen),
    [0, 0, 0, 1, 2, 2, 2, 2, 2, 2]
  );
  assert.deepEqual(
    phases.map(p => p.probe.settled),
    [0, 0, 0, 1, 1, 1, 2, 2, 2, 2]
  );
  assert.deepEqual(phases[6].probe.results, ['AUTH_RECOVERY_FAILED:stale', 'AUTH_RECOVERY_FAILED:stale']);
  assert.equal(phases[7].probe.aliveCalls, 1);
  const network = await json(path.join(base, 'network.json'));
  assert.deepEqual(
    network.requests.map(row => [row.path, row.batch, row.credential]),
    [
      ['/recovery/hold', 'headers-late', 'fresh'],
      ['/recovery/hold', 'body-late', 'fresh'],
      ['/recovery/anonymous', null, 'none']
    ]
  );
  assert.equal(network.activeHttp + network.activeSse + network.activeWs + network.upgrades, 0);
  for (const [file, h] of Object.entries(prepare.fixtures))
    assert.equal(await digest(path.join(root, 'tests/fixtures', file)), h);
  for (const [id, h] of Object.entries(prepare.generated))
    assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), h);
  return {
    profileFile,
    candidate: prepare.candidate,
    buildTool: prepare.buildTool,
    browser: capture.browser,
    prepare: prepare.logs,
    phases,
    network
  };
}
