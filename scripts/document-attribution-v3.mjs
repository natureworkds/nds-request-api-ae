import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Exact response identity, across all stages. Same URL or close timing is insufficient.
export function correlateDocumentResponses(records, target) {
  const assetKind = target.endsWith('.css') ? 'css' : 'js';
  const scopes = records.flatMap(record =>
    Object.entries(record.data.runs).map(([ui, run]) => ({
      name: record.name,
      ui,
      kinds: record.observedAssetKinds ?? run.fixtureNetworkAtStop.documentTrace?.assetKinds
    }))
  );
  const uncovered =
    scopes.length > 0 && scopes.every(scope => Array.isArray(scope.kinds) && !scope.kinds.includes(assetKind));
  const observations = [],
    owners = [],
    responses = [];
  for (const record of records)
    for (const [ui, result] of Object.entries(record.data.runs)) {
      const net = result.fixtureNetworkAtStop;
      const trace = net.documentTrace;
      if (trace) observations.push(...trace.observations.map(row => ({ ...row, record: record.name, ui })));
      if (result.documentTrace) {
        const documentId = result.documentTrace.documentId;
        const root = net.staticResponses.find(row => row.documentId === documentId && row.path === '/');
        owners.push({ documentId, record: record.name, ui, parentPath: '/rl30-' + ui + '.html', framePath: '/', root });
      }
      responses.push(
        ...net.staticResponses.filter(row => row.path === target).map(row => ({ ...row, record: record.name, ui }))
      );
    }
  return responses.map(response => {
    const requestId = response.request?.requestId;
    const matches = requestId
      ? observations.filter(
          row => row.kind === 'resource' && row.path === response.path && row.requestIds?.includes(requestId)
        )
      : [];
    const documents = [...new Set(matches.map(row => row.documentId))];
    const bindings = documents.length === 1 ? owners.filter(row => row.documentId === documents[0] && row.root) : [];
    return {
      response,
      matches,
      observationCoverage: { assetKind, scopes, uncovered },
      status:
        documents.length === 1 && bindings.length === 1
          ? 'attributed'
          : documents.length > 1
            ? 'ambiguous'
            : uncovered
              ? 'uncovered'
              : 'unattributed',
      ...(bindings.length === 1 ? { owner: bindings[0] } : {})
    };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  assert.equal(process.version, 'v22.22.2');
  const [input, output] = process.argv.slice(2);
  for (const file of [input, output]) assert.match(file, /^\.workbuddy\/[a-z0-9-]+\/[a-z0-9-]+\.json$/u);
  const data = JSON.parse(await readFile(input, 'utf8'));
  assert.match(data.target, /^\/assets\/[^/]+\.(?:js|css)$/u);
  const result = correlateDocumentResponses(data.records, data.target);
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  console.log(
    JSON.stringify({
      responses: result.length,
      failures: result
        .filter(row => row.response.status === 404)
        .map(row => ({
          requestId: row.response.request?.requestId,
          status: row.status,
          owner: row.owner && { documentId: row.owner.documentId, record: row.owner.record, ui: row.owner.ui }
        }))
    })
  );
}
