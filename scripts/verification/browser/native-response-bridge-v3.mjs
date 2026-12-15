import { nativeLoaderIdentity } from './native-url-attribution-v3.mjs';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const scope = row => JSON.stringify([row.processID ?? null, row.bootUUID ?? null]);
const key = (row, identity) => scope(row) + JSON.stringify(identity);
export function hasNativeResponseMarker(row, marker) {
  return (
    uuid.test(marker || '') &&
    row.eventMessage?.includes('NetworkResourceLoader::didReceiveResponse:') &&
    new RegExp('MIMEType=application/x-nds-' + marker + '(?:,|\\))', 'u').test(row.eventMessage)
  );
}
// Direct response marker only; never infer frames from URLs, timestamps or neighbouring resources.
export function bridgeNativeResponses(rows, responses) {
  return responses.map(response => {
    const marker = response.marker ?? response.nativeMarker;
    const base = { path: response.path, responseId: response.responseId ?? response.request?.requestId };
    if (!uuid.test(marker || '')) return { ...base, status: 'not-marked', owners: [] };
    const matches = rows.filter(row => hasNativeResponseMarker(row, marker));
    const valid = matches.flatMap(row => {
      const identity = nativeLoaderIdentity(row.eventMessage);
      const status = Number(/httpStatusCode=(\d+)/u.exec(row.eventMessage)?.[1]);
      const knownScope =
        Number.isSafeInteger(row.processID) &&
        row.processID > 0 &&
        typeof row.bootUUID === 'string' &&
        row.bootUUID.length > 0;
      return knownScope && identity && status === response.status ? [{ row, identity }] : [];
    });
    if (matches.length && valid.length !== matches.length)
      return { ...base, marker, status: 'mismatch', owners: [], historicalBackfill: false };
    const unique = new Map(valid.map(value => [key(value.row, value.identity), value]));
    const owners = [...unique.values()].map(({ row, identity }) => {
      const links = rows.filter(
        candidate =>
          scope(candidate) === scope(row) &&
          candidate.eventMessage?.includes('NetworkResourceLoader::startNetworkLoad:') &&
          JSON.stringify(nativeLoaderIdentity(candidate.eventMessage)) === JSON.stringify(identity)
      );
      const tasks = new Map();
      for (const link of links) {
        const task = /Task (<[^>]+>\.<(\d+)>)/u.exec(link.eventMessage);
        if (!task) continue;
        const created = rows.filter(
          candidate =>
            scope(candidate) === scope(row) &&
            candidate.eventMessage?.includes(task[1]) &&
            /created \[C\d+\]$/u.test(candidate.eventMessage)
        );
        const connections = [
          ...new Set(created.map(candidate => /created \[(C\d+)\]$/u.exec(candidate.eventMessage)[1]))
        ];
        tasks.set(task[1], { task: task[2], connections });
      }
      return {
        processID: row.processID,
        ...identity,
        tasks: [...tasks.values()],
        taskBinding: tasks.size === 1 ? 'unique' : tasks.size ? 'ambiguous' : 'none'
      };
    });
    return {
      ...base,
      marker,
      status: owners.length === 1 ? 'bound' : owners.length > 1 ? 'ambiguous' : matches.length ? 'mismatch' : 'missing',
      owners,
      evidence: 'exact MIME response marker and native identity; no URL-hash/time matching',
      historicalBackfill: false
    };
  });
}
