import test from 'node:test';
import assert from 'node:assert/strict';
import { HeapGraph, heapProperty, heapMapContains } from '../scripts/heap-graph-v3.mjs';

function fixture({ weak = false, table = true } = {}) {
  return new HeapGraph({
    snapshot: {
      meta: {
        node_fields: ['type', 'name', 'id', 'self_size', 'edge_count'],
        node_types: [['synthetic', 'object', 'array', 'native'], 'string', 'number', 'number', 'number'],
        edge_fields: ['type', 'name_or_index', 'to_node'],
        edge_types: [['property', 'internal', 'weak'], 'string_or_number', 'node']
      },
      node_count: 5,
      edge_count: 4
    },
    nodes: [0, 1, 1, 0, 1, 1, 2, 3, 24, 1, 2, 3, 5, 24, 1, 1, 4, 7, 24, 1, 3, 5, 9, 0, 0],
    edges: [0, 6, 5, table ? 1 : 0, 7, 10, weak ? 2 : 1, 8, 15, 0, 9, 20],
    strings: ['', 'root', 'Map', '', 'Object', 'true', 'map', 'table', '0', 'valid']
  });
}
test('own-property lookup preserves object IDs and safe boolean labels', () => {
  const g = fixture();
  assert.equal(heapProperty(g, 1, 'map').id, 3);
  assert.equal(heapProperty(g, 7, 'valid').name, 'true');
  assert.throws(() => heapProperty(g, 3, 'table'), /Missing own property/);
  assert.throws(() => heapProperty(g, 999, 'valid'), /Unknown heap object/);
});
test('Map membership requires a direct non-weak table entry, not transitive reachability', () => {
  const g = fixture(),
    map = heapProperty(g, 1, 'map');
  assert.equal(heapMapContains(g, map, 7), true);
  assert.equal(heapMapContains(g, map, 9), false);
  assert.equal(heapMapContains(g, map, 999), false);
  const h = fixture({ weak: true });
  assert.equal(heapMapContains(h, heapProperty(h, 1, 'map'), 7), false);
});
test('unknown Map layouts and non-Map objects fail instead of claiming absence', () => {
  const g = fixture({ table: false });
  assert.throws(() => heapMapContains(g, heapProperty(g, 1, 'map'), 7), /Unsupported Map table/);
  assert.throws(() => heapMapContains(g, g.label(3), 7));
  assert.throws(() => heapMapContains(g, { name: 'Map', id: 999 }, 7), /Unknown heap Map/);
});
