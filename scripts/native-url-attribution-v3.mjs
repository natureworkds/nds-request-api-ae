// Offline corroboration only. Never publish raw URL hashes, account data or pointers.
function nativeTime(value) {
  return Date.parse(value.replace(' ', 'T').replace(/([+-]\d{2})(\d{2})$/u, '$1:$2'));
}
function connections(rows) {
  return rows.flatMap(row => {
    const match = /^\[(C\d+) .*?:9560 [^\n]*?, url hash: ([a-f0-9]+)[^\n]*\] start$/u.exec(row.eventMessage || '');
    const time = nativeTime(row.timestamp || '');
    return match && Number.isFinite(time) ? [{ id: match[1], hash: match[2], time }] : [];
  });
}
export function analyzeNativeUrlAttribution(history, calibration, report) {
  const available = connections(calibration);
  const pairs = report.requests.map(request => {
    const time = Date.parse(request.utc);
    const ranked = available
      .map(row => ({ ...row, deltaMs: row.time - time }))
      .filter(row => Math.abs(row.deltaMs) <= 80)
      .sort((a, b) => Math.abs(a.deltaMs) - Math.abs(b.deltaMs));
    const nearest = ranked[0];
    const unique = nearest && (!ranked[1] || Math.abs(ranked[1].deltaMs) - Math.abs(nearest.deltaMs) > 5);
    return { path: request.path, row: unique ? nearest : undefined };
  });
  const grouped = new Map();
  for (const pair of pairs) {
    if (!grouped.has(pair.path)) grouped.set(pair.path, new Set());
    grouped.get(pair.path).add(pair.row?.hash);
  }
  const validCalibration =
    pairs.length === 5 &&
    pairs.filter(pair => pair.path === '/assets/index-DVXiga1L.js').length === 3 &&
    pairs.every(pair => pair.row) &&
    grouped.size === 3 &&
    [...grouped.values()].every(values => values.size === 1) &&
    new Set([...grouped.values()].map(values => [...values][0])).size === 3 &&
    new Set(pairs.map(pair => pair.row?.id)).size === 5;
  const oldConnections = connections(history);
  const errors = history.flatMap(row => {
    const match = /\[(C\d+):\d+\].*request_method="GET", response_status=404.*inbound_body_bytes=(\d+)/u.exec(
      row.eventMessage || ''
    );
    if (!match) return [];
    const connection = oldConnections.find(candidate => candidate.id === match[1]);
    const created = history.find(candidate => candidate.eventMessage?.endsWith('created [' + match[1] + ']'));
    const task = /Task (<[^>]+>\.<(\d+)>)/u.exec(created?.eventMessage || '');
    return [{ connection, id: match[1], task, bytes: Number(match[2]), timestamp: row.timestamp }];
  });
  return {
    validCalibration,
    timingRule:
      'Nearest native connection within80ms and separated from next candidate by>5ms; corroboration, not an exact response bridge.',
    calibration: pairs.map((pair, sequence) => ({
      sequence,
      path: pair.path,
      matched: !!pair.row,
      deltaMs: pair.row?.deltaMs
    })),
    historical404Transactions: errors.length,
    candidates: errors.map(error => ({
      connection: error.id,
      task: error.task?.[2],
      method: 'GET',
      status: 404,
      inboundBodyBytes: error.bytes,
      timestamp: error.timestamp,
      calibratedTargetUrlHashMatches:
        !!validCalibration &&
        pairs
          .filter(pair => pair.path === '/assets/index-DVXiga1L.js')
          .every(pair => pair.row?.hash === error.connection?.hash),
      normalLoaderReference:
        !!error.task &&
        history.some(
          row =>
            row.eventMessage?.includes('NetworkResourceLoader::startNetworkLoad:') &&
            row.eventMessage.includes(error.task[1])
        )
    })),
    upperLevelPageFrameOrSpeculativeObject: 'unverified',
    exactResponseIdBridge: false,
    limitation:
      '32bit diagnostic hashes can collide. Path matching relies on controlled sequential timing; historical originating object cannot be reconstructed from this alone.'
  };
}
