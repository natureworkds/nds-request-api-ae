import test from 'node:test';
import assert from 'node:assert/strict';
import { longProfileBudget as budget, plateau, repeatWindows } from '../scripts/long-profile-window-v3.mjs';

const samples = (usage, backing = () => 1000) =>
  Array.from({ length: 5 }, (_, window) =>
    [20000, 40000, 80000].map(offset => ({
      elapsedMs: window * 120000 + offset,
      usedSize: usage(window),
      backingStorageSize: backing(window)
    }))
  ).flat();
test('older CDP samples lacking backing storage leave the combined budget unverified', () => {
  const rows = samples(() => 1000000).map(({ usedSize, elapsedMs }) => ({ usedSize, elapsedMs }));
  const result = plateau(rows, 600000);
  assert.equal(result.status, 'insufficient-observation');
  assert.equal(result.reason, 'missing-heap-metric');
  assert.equal(result.windows.at(-1).backingMedian, null);
});
test('extended observations retain both fixed windows and do not clamp the sixth window into the fifth', () => {
  const rows = Array.from({ length: 6 }, (_, i) =>
    [20000, 40000, 80000].map(t => ({
      elapsedMs: i * 120000 + t,
      usedSize: i === 5 ? 2000000 : 1000000,
      backingStorageSize: 1000
    }))
  ).flat();
  const result = repeatWindows(rows, 720000);
  assert.equal(result[0].result.status, 'observed-window-plateau');
  assert.equal(result[1].result.status, 'not-stable-in-window');
  assert.equal(result[1].result.windows[4].samples, 3);
  assert.equal(repeatWindows(rows, 600000)[1].result.status, 'insufficient-observation');
});
test('bounded noise with enough wall time qualifies only as observed-window plateau', () => {
  const result = plateau(
    samples(i => 1000000 + i * 100),
    600001
  );
  assert.equal(result.status, 'observed-window-plateau');
  assert.equal(result.slopeBytesPerMinute, 50);
});
test('short time and sparse final windows stay inconclusive', () => {
  assert.equal(
    plateau(
      samples(() => 1000000),
      599999
    ).status,
    'insufficient-observation'
  );
  assert.equal(plateau(samples(() => 1000000).slice(0, -1), 600000).status, 'insufficient-observation');
});
test('sustained positive drift is not a plateau', () => {
  assert.equal(
    plateau(
      samples(i => 1000000 + i * 20000),
      600000
    ).status,
    'not-stable-in-window'
  );
});
test('large decreasing heap is also not a stable window', () => {
  assert.equal(
    plateau(
      samples(i => 2000000 - i * 20000),
      600000
    ).status,
    'not-stable-in-window'
  );
});
test('large central excursion cannot hide behind zero slope', () => {
  const result = plateau(
    samples(i => 1000000 + (i === 3 ? 100000 : 0)),
    600000
  );
  assert.equal(result.slopeBytesPerMinute, 0);
  assert.equal(result.status, 'not-stable-in-window');
});
test('stable JS does not waive backing-storage range', () => {
  assert.equal(
    plateau(
      samples(
        () => 1000000,
        i => i * 100000
      ),
      600000
    ).status,
    'not-stable-in-window'
  );
  assert.ok(Object.isFrozen(budget));
});
