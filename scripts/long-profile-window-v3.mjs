export const longProfileBudget = Object.freeze({
  phaseMs: 600000,
  windowMs: 120000,
  minimumSamples: 3,
  slopeBytesPerMinute: 4096,
  rangeBytes: 65536,
  driftBytes: 32768,
  backingRangeBytes: 65536
});
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function repeatWindows(samples, elapsedMs) {
  return [600000, 720000].map(endMs => ({
    endMs,
    result: plateau(
      samples
        .filter(row => row.elapsedMs > endMs - 600000 && row.elapsedMs <= endMs)
        .map(row => ({ ...row, elapsedMs: row.elapsedMs - (endMs - 600000) })),
      Math.min(600000, elapsedMs - (endMs - 600000))
    )
  }));
}
export function plateau(samples, durationMs) {
  const b = longProfileBudget;
  const windows = Array.from({ length: 5 }, (_, index) => {
    const rows = samples.filter(row => Math.min(4, Math.floor(row.elapsedMs / b.windowMs)) === index);
    return {
      index,
      samples: rows.length,
      usedMedian: rows.length && rows.every(row => Number.isFinite(row.usedSize))
        ? median(rows.map(row => row.usedSize)) : null,
      backingMedian: rows.length && rows.every(row => Number.isFinite(row.backingStorageSize))
        ? median(rows.map(row => row.backingStorageSize)) : null
    };
  });
  const tail = windows.slice(-3);
  if (durationMs < b.phaseMs || tail.some(w => w.samples < b.minimumSamples))
    return { status: 'insufficient-observation', windows };
  if (tail.some(w => w.usedMedian === null || w.backingMedian === null))
    return { status: 'insufficient-observation', reason: 'missing-heap-metric', windows };
  // Window midpoints are2minutes apart. With three points, OLS slope=(last-first)/4minutes.
  const drift = tail[2].usedMedian - tail[0].usedMedian;
  const slope = drift / 4;
  const range = Math.max(...tail.map(x => x.usedMedian)) - Math.min(...tail.map(x => x.usedMedian));
  const backingRange = Math.max(...tail.map(x => x.backingMedian)) - Math.min(...tail.map(x => x.backingMedian));
  return {
    status:
      Math.abs(slope) <= b.slopeBytesPerMinute &&
      Math.abs(drift) <= b.driftBytes &&
      range <= b.rangeBytes &&
      backingRange <= b.backingRangeBytes
        ? 'observed-window-plateau'
        : 'not-stable-in-window',
    windows,
    slopeBytesPerMinute: slope,
    driftBytes: drift,
    rangeBytes: range,
    backingRangeBytes: backingRange
  };
}
