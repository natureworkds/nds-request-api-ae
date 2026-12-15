// Offline corroboration only. Never publish raw URL hashes, account data or pointers.
export function nativeLoaderIdentity(message) {
  const ids = /pageProxyID=(\d+), webPageID=(\d+), frameID=(\d+), resourceID=(\d+)/u.exec(message || '');
  return ids ? { pageProxyID: ids[1], webPageID: ids[2], frameID: ids[3], resourceID: ids[4] } : undefined;
}
function nativeTime(value) {
  return Date.parse(value.replace(' ', 'T').replace(/([+-]\d{2})(\d{2})$/u, '$1:$2'));
}
function connections(rows) {
  return rows.flatMap(row => {
    const match = /^\[(C\d+) .*?:9560 [^\n]*?, url hash: ([a-f0-9]+)[^\n]*\] start$/u.exec(row.eventMessage || '');
    const time = nativeTime(row.timestamp || '');
    const main = /, main document url hash: ([a-f0-9]+)/u.exec(row.eventMessage || '');
    return match && Number.isFinite(time) ? [{ id: match[1], hash: match[2], mainHash: main?.[1], time }] : [];
  });
}
function matchPairs(calibration, report) {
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
  return { pairs, grouped };
}

export function analyzeNativeUrlAttribution(history, calibration, report) {
  const { pairs, grouped } = matchPairs(calibration, report);
  const validCalibration =
    pairs.length === 5 &&
    pairs.filter(pair => pair.path === '/assets/index-DVXiga1L.js').length === 3 &&
    pairs.every(pair => pair.row) &&
    grouped.size === 3 &&
    [...grouped.values()].every(values => values.size === 1) &&
    new Set([...grouped.values()].map(values => [...values][0])).size === 3 &&
    new Set(pairs.map(pair => pair.row?.id)).size === 5;
  const errors = errorTasks(history);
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

function errorTasks(history) {
  const oldConnections = connections(history);
  return history.flatMap(row => {
    const match = /\[(C\d+):\d+\].*request_method="GET", response_status=404.*inbound_body_bytes=(\d+)/u.exec(
      row.eventMessage || ''
    );
    if (!match) return [];
    const connection = oldConnections.find(candidate => candidate.id === match[1]);
    const created = history.find(candidate => candidate.eventMessage?.endsWith('created [' + match[1] + ']'));
    const task = /Task (<[^>]+>\.<(\d+)>)/u.exec(created?.eventMessage || '');
    return [{ connection, id: match[1], task, bytes: Number(match[2]), timestamp: row.timestamp }];
  });
}

export function analyzeNativeOwnership(history, calibration, report) {
  const { pairs, grouped } = matchPairs(calibration, report);
  const targets = ['/assets/index-DVXiga1L.js', '/assets/index-Dq5UrK7z.js', '/assets/locales-C2fTIFp5.css'];
  const contexts = report.flags?.includes('--context-paths')
    ? ['/', '/home', '/rl30-antd.html', '/rl30-naive.html']
    : ['/'];
  const expectedCount = targets.length * 3 + contexts.length;
  const validCalibration =
    pairs.length === expectedCount &&
    pairs.every(pair => pair.row) &&
    targets.every(path => pairs.filter(pair => pair.path === path).length === 3) &&
    contexts.every(path => pairs.filter(pair => pair.path === path).length === 1) &&
    grouped.size === targets.length + contexts.length &&
    [...grouped.values()].every(values => values.size === 1) &&
    new Set([...grouped.values()].map(values => [...values][0])).size === targets.length + contexts.length &&
    new Set(pairs.map(pair => pair.row.id)).size === expectedCount;
  const errors = errorTasks(history);
  const root = pairs.find(pair => pair.path === '/');
  return {
    validCalibration,
    calibration: pairs.map((pair, sequence) => ({
      sequence,
      path: pair.path,
      matched: !!pair.row,
      deltaMs: pair.row?.deltaMs
    })),
    candidates: errors.map(error => {
      const taskRows = error.task ? history.filter(row => row.eventMessage?.includes(error.task[1])) : [];
      const direct = taskRows.filter(row => row.eventMessage.includes('NetworkResourceLoader::startNetworkLoad:'));
      const owners = direct.flatMap(row => {
        const identity = nativeLoaderIdentity(row.eventMessage);
        return identity ? [identity] : [];
      });
      const paths = validCalibration
        ? targets.filter(path =>
            pairs.filter(pair => pair.path === path).every(pair => pair.row.hash === error.connection?.hash)
          )
        : [];
      return {
        connection: error.id,
        task: error.task?.[2],
        status: 404,
        inboundBodyBytes: error.bytes,
        corroboratedPaths: paths,
        exactResponseIdBridge: false,
        mainDocumentRootHashMatches:
          !!validCalibration && !!error.connection?.mainHash && error.connection.mainHash === root?.row?.hash,
        corroboratedMainDocumentPaths: validCalibration
          ? contexts.filter(path => pairs.find(pair => pair.path === path)?.row?.hash === error.connection?.mainHash)
          : [],
        exactLoaderOwners: [...new Map(owners.map(owner => [JSON.stringify(owner), owner])).values()],
        taskLogRows: taskRows.length,
        nonzeroTaskActivities: taskRows.filter(row => row.activityIdentifier || row.parentActivityIdentifier).length,
        maxLoggedBacktraceFrames: Math.max(0, ...taskRows.map(row => row.backtrace?.frames?.length || 0)),
        upperObject: owners.length ? 'normal-loader-by-exact-task-reference' : 'unverified'
      };
    }),
    limitation:
      'URL hashes/timing only corroborate transport candidates. Root URL does not identify a Page/Frame. Zero activities, shared log traceIDs and single logging-site frames do not establish ownership.'
  };
}
