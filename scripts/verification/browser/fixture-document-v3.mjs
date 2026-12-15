import { randomUUID } from 'node:crypto';

// Injected only into explicitly instrumented fixture HTML, never into the frozen SDK.
export function installDocumentTrace(identity) {
  const queue = [],
    stats = { dropped: 0, postFailures: 0, sent: 0 };
  let timer,
    flushing = false;
  const asset = value => {
    try {
      const url = new URL(value, location.href);
      return url.origin === location.origin && /^\/assets\/[^/]+\.(?:js|css)$/u.test(url.pathname)
        ? url.pathname
        : undefined;
    } catch {
      return undefined;
    }
  };
  async function flush() {
    if (flushing) return;
    flushing = true;
    clearTimeout(timer);
    try {
      while (queue.length) {
        const rows = queue.splice(0, 32);
        try {
          const response = await fetch('/control/document-observation', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...identity, rows })
          });
          if (!response.ok) throw new Error('Observation rejected');
          stats.sent += rows.length;
        } catch {
          stats.postFailures += rows.length;
        }
      }
    } finally {
      flushing = false;
    }
  }
  function add(row) {
    if (queue.length >= 128) {
      stats.dropped++;
      return;
    }
    queue.push(row);
    clearTimeout(timer);
    timer = setTimeout(flush, 25);
  }
  Object.defineProperty(window, '__ndsDocumentTrace', { value: { identity, stats, flush } });
  add({ kind: 'document-start', path: location.pathname, topLevel: window === window.top });
  addEventListener(
    'error',
    event => {
      const target = event.target;
      const path = asset(target?.src || target?.href);
      if (path) add({ kind: 'resource-error', path, tag: target.tagName, rel: target.rel || '' });
    },
    true
  );
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const path = asset(entry.name);
        if (!path) continue;
        const ids = Array.from(entry.serverTiming ?? [])
          .filter(item => item.name === 'nds')
          .map(item => item.description);
        add({
          kind: 'resource',
          path,
          initiatorType: entry.initiatorType,
          startTime: entry.startTime,
          duration: entry.duration,
          responseStatus: Number.isInteger(entry.responseStatus) ? entry.responseStatus : undefined,
          requestIds: ids
        });
      }
    }).observe({ type: 'resource', buffered: true });
  } catch {
    add({ kind: 'observer-unavailable' });
  }
}

export function fixtureDocuments(enabled, stage) {
  const documents = [],
    observations = [];
  let dropped = 0,
    rejected = 0;
  const uuid = value => typeof value === 'string' && /^[0-9a-f-]{36}$/u.test(value);
  function instrument(body) {
    if (!enabled) return { body };
    if (documents.length >= 32) throw new Error('Document trace registration capacity');
    const documentId = randomUUID(),
      identity = { documentId, servedStage: stage };
    const text = body.toString('utf8');
    if (!/<head\b[^>]*>/iu.test(text)) throw new Error('No head for explicit document instrumentation');
    documents.push(identity);
    const script = '<script>(' + installDocumentTrace.toString() + ')(' + JSON.stringify(identity) + ');</script>';
    return { body: Buffer.from(text.replace(/<head\b[^>]*>/iu, match => match + script)), documentId };
  }
  async function handle(req, res, url) {
    if (!enabled || url.pathname !== '/control/document-observation') return false;
    if (req.method !== 'POST' || req.headers.origin !== 'http://' + req.headers.host) {
      res.writeHead(403).end();
      return true;
    }
    try {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 65536) throw new Error('Oversized document observations');
      }
      const data = JSON.parse(text);
      if (
        !uuid(data.documentId) ||
        !['naive', 'antd', 'test'].includes(data.servedStage) ||
        !Array.isArray(data.rows) ||
        data.rows.length > 32
      )
        throw new Error('Invalid document observations');
      for (const row of data.rows) {
        if (!['document-start', 'resource-error', 'resource', 'observer-unavailable'].includes(row.kind))
          throw new Error('Invalid observation kind');
        if (row.path !== undefined && !/^(?:\/|\/home|\/assets\/[^/]+\.(?:js|css))$/u.test(row.path))
          throw new Error('Invalid observation path');
        const clean = {
          documentId: data.documentId,
          servedStage: data.servedStage,
          receivedStage: stage,
          kind: row.kind
        };
        if (row.path) clean.path = row.path.slice(0, 256);
        for (const key of ['startTime', 'duration', 'responseStatus'])
          if (typeof row[key] === 'number' && Number.isFinite(row[key])) clean[key] = row[key];
        for (const key of ['initiatorType', 'tag', 'rel'])
          if (typeof row[key] === 'string') clean[key] = row[key].slice(0, 32);
        if (typeof row.topLevel === 'boolean') clean.topLevel = row.topLevel;
        if (row.requestIds !== undefined) {
          if (
            !Array.isArray(row.requestIds) ||
            row.requestIds.length > 8 ||
            !row.requestIds.every(value => /^[0-9a-f-]{36}-\d{1,6}$/u.test(value))
          )
            throw new Error('Invalid request identity');
          clean.requestIds = row.requestIds;
        }
        if (observations.length < 512) observations.push(clean);
        else dropped++;
      }
      res.writeHead(204).end();
    } catch {
      rejected++;
      res.writeHead(400).end();
    }
    return true;
  }
  return {
    instrument,
    handle,
    summary: () =>
      enabled
        ? {
            documentTrace: { observerVersion: 2, assetKinds: ['js', 'css'], documents, observations, dropped, rejected }
          }
        : {}
  };
}
