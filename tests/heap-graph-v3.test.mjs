import test from 'node:test';
import assert from 'node:assert/strict';
import { HeapGraph, compareHeaps, safeLabel } from '../scripts/heap-graph-v3.mjs';

function fixture({ reordered = false, self = 24, removed = false } = {}) {
  const strings = ['', 'root', 'owner', 'payload secret', 'secret', 'link'];
  const fields = reordered
    ? ['id', 'edge_count', 'self_size', 'name', 'type']
    : ['type', 'name', 'id', 'self_size', 'edge_count'];
  const specs = [
    { type: 0, name: 1, id: 1, self_size: 0, edge_count: removed ? 1 : 2 },
    { type: 1, name: 2, id: 3, self_size: self, edge_count: 1 },
    { type: 2, name: 3, id: 5, self_size: 32, edge_count: 0 }
  ];
  const n = fields.length;
  return {
    snapshot: {
      meta: {
        node_fields: fields,
        node_types: fields.map(field => (field === 'type' ? ['synthetic', 'object', 'string'] : 'number')),
        edge_fields: ['name_or_index', 'to_node', 'type'],
        edge_types: ['string_or_number', 'node', ['property', 'weak', 'element']]
      },
      node_count: 3,
      edge_count: removed ? 2 : 3
    },
    nodes: specs.flatMap(node => fields.map(field => node[field])),
    // The only edge to node2 is weak. Owner loops back to root.
    edges: [...[2, n, 0], ...(removed ? [] : [4, 2 * n, 1]), 5, 0, 0],
    strings
  };
}
test('non-weak root path excludes weak-only nodes and terminates on cycles', () => {
  const g = new HeapGraph(fixture());
  assert.deepEqual(
    g.path(1).map(step => step.node.id),
    [1, 3]
  );
  assert.equal(g.path(2), null);
  assert.equal(g.path(1)[1].via.name, 'owner');
});
test('metadata offsets drive node and edge interpretation', () => {
  const g = new HeapGraph(fixture({ reordered: true }));
  assert.deepEqual(g.label(1), { id: 3, type: 'object', name: 'owner', selfBytes: 24 });
  assert.equal(g.path(1)[1].via.type, 'property');
});
test('census compares shallow sizes of stable IDs without calling them retained size', () => {
  const g = new HeapGraph(fixture());
  const h = new HeapGraph(fixture({ self: 40 }));
  assert.equal(compareHeaps(g, h).selfBytesDelta, 16);
  assert.deepEqual(compareHeaps(g, h).groups, [{ group: 'object:owner', countDelta: 0, selfBytesDelta: 16 }]);
});
test('comparison includes negative deltas and does not equate absence of path with absence of snapshot node', () => {
  const g = new HeapGraph(fixture({ self: 40, removed: true }));
  const h = new HeapGraph(fixture());
  assert.equal(compareHeaps(g, h).selfBytesDelta, -16);
  assert.equal(g.count, 3);
  assert.equal(g.path(2), null);
});
test('snapshot string content and sensitive labels are omitted from reports', () => {
  const g = new HeapGraph(fixture());
  assert.equal(g.label(2).name, '<value omitted>');
  assert.ok(!JSON.stringify([...g.census()]).includes('payload secret'));
  assert.ok(!safeLabel('http://fixture/socket?ticket=private').includes('private'));
  assert.ok(!safeLabel('/Users/private/key').includes('private'));
});
test('malformed offsets, counts and IDs fail before graph analysis', () => {
  for (const mutate of [
    d => {
      d.edges[1] = 4;
    },
    d => {
      d.edges[1] = 99;
    },
    d => {
      d.snapshot.node_count = 4;
    },
    d => {
      d.nodes[7] = 1;
    },
    d => {
      d.nodes[4] = 1;
    }
  ]) {
    const data = fixture();
    mutate(data);
    assert.throws(() => new HeapGraph(data));
  }
});
