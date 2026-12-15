import test from 'node:test';
import assert from 'node:assert/strict';
import { isDirectQueueFrame } from '../../scripts/verification/heap/heap-graph-v3.mjs';
const queue = { node: { type: 'object', name: 'Array' }, via: { type: 'property', name: 'queue' } };
const frame = { node: { type: 'object', name: 'minified' }, via: { type: 'element', name: '0' } };
test('direct queue child qualifies independently of minified class name', () => {
  assert.equal(isDirectQueueFrame({ viaAllocationSite: false, path: [queue, frame] }), true);
});
test('release closure descendants are not counted as additional direct queue entries', () => {
  assert.equal(
    isDirectQueueFrame({
      viaAllocationSite: false,
      path: [queue, frame, { node: { type: 'closure', name: '' }, via: { name: 'release' } }, frame]
    }),
    false
  );
});
test('allocation templates, parser holders, missing and non-array parents are excluded', () => {
  assert.equal(isDirectQueueFrame({ viaAllocationSite: true, path: [queue, frame] }), false);
  assert.equal(
    isDirectQueueFrame({ path: [{ node: { type: 'object', name: 'Parser' }, via: { name: 'data' } }, frame] }),
    false
  );
  assert.equal(isDirectQueueFrame({}), false);
  assert.equal(isDirectQueueFrame({ path: [queue, { ...frame, via: { type: 'property', name: 'extra' } }] }), false);
  assert.equal(isDirectQueueFrame({ path: [{ ...queue, via: { type: 'context', name: 'queue' } }, frame] }), false);
  assert.equal(
    isDirectQueueFrame({ path: [{ node: { type: 'object', name: 'Object' }, via: { name: 'queue' } }, frame] }),
    false
  );
});
