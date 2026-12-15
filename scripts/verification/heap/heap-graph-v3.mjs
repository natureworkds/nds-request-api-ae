import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Local evidence tooling, never imported by the SDK. No dominator/retained-size claim.
export class HeapGraph {
  constructor(data) {
    const meta = data.snapshot.meta;
    this.nodes = data.nodes;
    this.edges = data.edges;
    this.strings = data.strings;
    this.nf = meta.node_fields.length;
    this.ef = meta.edge_fields.length;
    this.n = Object.fromEntries(meta.node_fields.map((name, index) => [name, index]));
    this.e = Object.fromEntries(meta.edge_fields.map((name, index) => [name, index]));
    for (const name of ['type', 'name', 'id', 'self_size', 'edge_count']) assert.ok(name in this.n);
    for (const name of ['type', 'name_or_index', 'to_node']) assert.ok(name in this.e);
    this.nodeTypes = meta.node_types[this.n.type];
    this.edgeTypes = meta.edge_types[this.e.type];
    this.count = this.nodes.length / this.nf;
    assert.equal(this.count, data.snapshot.node_count);
    assert.equal(this.edges.length / this.ef, data.snapshot.edge_count);
    this.starts = new Uint32Array(this.count + 1);
    this.ids = new Map();
    for (let i = 0; i < this.count; i++) {
      this.starts[i + 1] = this.starts[i] + this.value(i, 'edge_count') * this.ef;
      const id = this.value(i, 'id');
      assert.ok(Number.isSafeInteger(id) && !this.ids.has(id));
      this.ids.set(id, i);
    }
    assert.equal(this.starts[this.count], this.edges.length);
    for (let edge = 0; edge < this.edges.length; edge += this.ef) {
      const offset = this.edges[edge + this.e.to_node];
      assert.ok(offset >= 0 && offset < this.nodes.length && offset % this.nf === 0);
    }
  }
  value(index, field) {
    return this.nodes[index * this.nf + this.n[field]];
  }
  type(index) {
    return this.nodeTypes[this.value(index, 'type')];
  }
  name(index) {
    return this.strings[this.value(index, 'name')];
  }
  label(index) {
    const type = this.type(index);
    // Strings and numbers can contain message payloads/tickets. Never publish their values.
    const name = /string|number|symbol|bigint/u.test(type) ? '<value omitted>' : safeLabel(this.name(index));
    return { id: this.value(index, 'id'), type, name, selfBytes: this.value(index, 'self_size') };
  }
  group(index) {
    const { type, name } = this.label(index);
    return type + ':' + name;
  }
  edgeLabel(edge) {
    const type = this.edgeTypes[this.edges[edge + this.e.type]],
      value = this.edges[edge + this.e.name_or_index];
    return { type, name: ['element', 'hidden'].includes(type) ? String(value) : safeLabel(this.strings[value]) };
  }
  paths() {
    if (this.parents) return;
    const parents = new Int32Array(this.count).fill(-1),
      parentEdges = new Int32Array(this.count).fill(-1),
      queue = new Uint32Array(this.count);
    let head = 0,
      tail = 1;
    parents[0] = 0;
    while (head < tail) {
      const owner = queue[head++];
      for (let edge = this.starts[owner]; edge < this.starts[owner + 1]; edge += this.ef) {
        if (this.edgeTypes[this.edges[edge + this.e.type]] === 'weak') continue;
        const target = this.edges[edge + this.e.to_node] / this.nf;
        if (parents[target] >= 0) continue;
        parents[target] = owner;
        parentEdges[target] = edge;
        queue[tail++] = target;
      }
    }
    this.parents = parents;
    this.parentEdges = parentEdges;
  }
  path(index) {
    this.paths();
    if (this.parents[index] < 0) return null;
    const result = [];
    for (let current = index; ; current = this.parents[current]) {
      result.push({ node: this.label(current), via: current ? this.edgeLabel(this.parentEdges[current]) : null });
      if (current === 0) break;
    }
    return result.reverse();
  }
  census() {
    const groups = new Map();
    for (let index = 0; index < this.count; index++) {
      const key = this.group(index),
        entry = groups.get(key) ?? { count: 0, selfBytes: 0 };
      entry.count++;
      entry.selfBytes += this.value(index, 'self_size');
      groups.set(key, entry);
    }
    return groups;
  }
}

export function safeLabel(value = '') {
  if (value.length > 120 || /(?:https?:|file:|Bearer |ticket=|\/Users\/|[\r\n])/u.test(value)) {
    return '<omitted:' + createHash('sha256').update(value).digest('hex').slice(0, 12) + '>';
  }
  return value;
}

/** Relation qualification for a preselected value/release candidate; not a universal class detector. */
export function isDirectQueueFrame(hit) {
  const parent = hit.path?.at(-2);
  return (
    !hit.viaAllocationSite &&
    parent?.via?.type === 'property' &&
    parent?.via?.name === 'queue' &&
    parent.node.type === 'object' &&
    parent.node.name === 'Array' &&
    hit.path.at(-1)?.via?.type === 'element'
  );
}

/** Preserve attribute-fingerprint candidates before applying experiment-specific relations. */
export function findHeapCandidates(g, fields) {
  const hits = Object.fromEntries(Object.keys(fields).map(key => [key, []]));
  for (let i = 0; i < g.count; i++) {
    if (g.type(i) !== 'object') continue;
    const props = new Set();
    for (let edge = g.starts[i]; edge < g.starts[i + 1]; edge += g.ef)
      if (g.edgeTypes[g.edges[edge + g.e.type]] === 'property') props.add(g.strings[g.edges[edge + g.e.name_or_index]]);
    for (const [kind, keys] of Object.entries(fields)) {
      if (!keys.every(key => props.has(key))) continue;
      const steps = g.path(i);
      hits[kind].push({
        node: g.label(i),
        path: steps,
        viaAllocationSite: steps?.some(step => step.node.name === 'system / AllocationSite') ?? false
      });
    }
  }
  return hits;
}

export function heapProperty(g, id, name) {
  const index = g.ids.get(id);
  assert.ok(index !== undefined, 'Unknown heap object ID');
  for (let edge = g.starts[index]; edge < g.starts[index + 1]; edge += g.ef)
    if (g.edgeTypes[g.edges[edge + g.e.type]] === 'property' && g.strings[g.edges[edge + g.e.name_or_index]] === name)
      return g.label(g.edges[edge + g.e.to_node] / g.nf);
  assert.fail('Missing own property: ' + name);
}

// Scoped to V8 Map -> internal table, not a general Map decoder. Fail closed.
export function heapMapContains(g, map, id) {
  return collectionContains(g, map, id, 'Map');
}
export function heapSetContains(g, set, id) {
  return collectionContains(g, set, id, 'Set');
}
function collectionContains(g, map, id, kind) {
  assert.equal(map.name, kind);
  const index = g.ids.get(map.id);
  assert.ok(index !== undefined, 'Unknown heap ' + kind + ' ID');
  for (let edge = g.starts[index]; edge < g.starts[index + 1]; edge += g.ef) {
    if (
      g.edgeTypes[g.edges[edge + g.e.type]] !== 'internal' ||
      g.strings[g.edges[edge + g.e.name_or_index]] !== 'table'
    )
      continue;
    const table = g.edges[edge + g.e.to_node] / g.nf;
    for (let item = g.starts[table]; item < g.starts[table + 1]; item += g.ef)
      if (g.edgeTypes[g.edges[item + g.e.type]] !== 'weak' && g.value(g.edges[item + g.e.to_node] / g.nf, 'id') === id)
        return true;
    return false;
  }
  assert.fail('Unsupported ' + kind + ' table shape');
}

export async function loadHeap(file) {
  assert.ok((await stat(file)).size <= 64 * 1024 * 1024, 'Local analyzer input exceeds64MiB');
  const bytes = await readFile(file);
  return {
    graph: new HeapGraph(JSON.parse(bytes)),
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex')
  };
}

export function compareHeaps(before, after) {
  const old = before.census(),
    next = after.census();
  const groups = [...new Set([...old.keys(), ...next.keys()])].map(key => ({
    group: key,
    countDelta: (next.get(key)?.count ?? 0) - (old.get(key)?.count ?? 0),
    selfBytesDelta: (next.get(key)?.selfBytes ?? 0) - (old.get(key)?.selfBytes ?? 0)
  }));
  const total = graph =>
    graph.nodes.reduce((sum, value, offset) => sum + (offset % graph.nf === graph.n.self_size ? value : 0), 0);
  return {
    nodeDelta: after.count - before.count,
    selfBytesDelta: total(after) - total(before),
    groups: groups
      .filter(item => item.countDelta || item.selfBytesDelta)
      .sort((a, b) => b.selfBytesDelta - a.selfBytesDelta)
  };
}
