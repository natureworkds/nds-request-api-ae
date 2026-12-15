import assert from 'node:assert/strict';
import { bridgeNativeResponses, hasNativeResponseMarker } from './native-response-bridge-v3.mjs';

// Read completed NDJSON captures only. Headers/completion counters are not events;
// malformed/truncated records must not silently become evidence of an empty stream.
export function parseNativeLogLines(text) {
  const rows = [];
  for (const [index, line] of text.split(/\r?\n/u).entries()) {
    const value = line.trim();
    if (!value || value.startsWith('Filtering the log data using ')) continue;
    let row;
    try {
      row = JSON.parse(value);
    } catch {
      throw new Error('Invalid native log record at line ' + (index + 1));
    }
    if (row?.eventType === 'logEvent' && typeof row.eventMessage === 'string') rows.push(row);
    else if (!(Number.isInteger(row?.count) && 'finished' in row))
      throw new Error('Unsupported native log record at line ' + (index + 1));
  }
  return rows;
}

// Output is sanitized: no raw eventMessage, session GUID, boot UUID or pointer.
// A positive stream control proves observation of those controls, not completeness.
export function assessNativeLogQuality({ streamExit, liveRows, archiveRows, controls, processID }) {
  assert.ok(Number.isSafeInteger(processID) && processID > 0, 'Positive target PID required');
  assert.ok(controls.length > 0, 'Nonempty controls required');
  assert.equal(new Set(controls.map(row => row.marker)).size, controls.length, 'Distinct markers required');
  for (const row of controls) {
    assert.match(row.marker, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u);
    assert.ok(Number.isInteger(row.status) && row.status >= 100 && row.status <= 599);
  }
  const scopedLive = liveRows.filter(row => row.processID === processID);
  const scopedArchive = archiveRows.filter(row => row.processID === processID);
  const liveControls = controls.map(control => {
    const matches = scopedLive.filter(row => hasNativeResponseMarker(row, control.marker));
    const statuses = new Set(matches.map(row => Number(/httpStatusCode=(\d+)/u.exec(row.eventMessage)?.[1])));
    return {
      responseId: control.responseId,
      observed: matches.length > 0 && statuses.size === 1 && statuses.has(control.status),
      matchedEvents: matches.length
    };
  });
  const archiveControls = bridgeNativeResponses(scopedArchive, controls);
  const archiveBound = archiveControls.filter(row => row.status === 'bound').length;
  const archiveTaskBound = archiveControls.filter(
    row => row.status === 'bound' && row.owners[0].taskBinding === 'unique'
  ).length;
  const liveObserved = liveControls.filter(row => row.observed).length;
  const status =
    streamExit !== 0
      ? 'stream-failed'
      : liveObserved === controls.length
        ? 'live-controls-observed'
        : archiveBound === controls.length
          ? 'archive-positive-live-incomplete'
          : 'unverified';
  return {
    status,
    processID,
    streamExit,
    liveEvents: liveRows.length,
    targetProcessLiveEvents: scopedLive.length,
    expectedControls: controls.length,
    liveObserved,
    archiveBound,
    archiveTaskBound,
    liveControls,
    archiveControls,
    targetAbsenceProven: false,
    historicalBackfill: false
  };
}
