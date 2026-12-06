import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fixtureDocuments } from './fixture-document-v3.mjs';

// Diagnostic metadata only: retain no arbitrary URLs, credentials or cookies.
export function staticRequestContext(req, pathname, stage, sequence) {
  let referer;
  try {
    const url = new URL(req.headers.referer);
    if (url.origin === 'http://' + req.headers.host) {
      const allowed = /^(?:\/|\/rl30-(?:naive|antd)\.html|\/assets\/[^/]+\.(?:js|css))$/u.test(url.pathname);
      const tag = url.searchParams.get('nds-acceptance');
      referer = {
        path: allowed ? url.pathname.slice(0, 256) : 'other-local-path',
        ...(tag && /^[a-zA-Z0-9-]{1,80}$/u.test(tag) ? { navigationTag: tag } : {})
      };
    }
  } catch {
    /* Missing, invalid or foreign Referer is not evidence of an initiator. */
  }
  const select = (key, allowed) => (allowed.includes(req.headers[key]) ? req.headers[key] : 'unavailable');
  return {
    sequence,
    stage,
    path: pathname.slice(0, 256),
    elapsedMs: Math.round(performance.now()),
    ...(referer ? { referer } : {}),
    destination: select('sec-fetch-dest', ['document', 'iframe', 'script', 'style', 'empty', 'image', 'font']),
    mode: select('sec-fetch-mode', ['navigate', 'cors', 'no-cors', 'same-origin']),
    site: select('sec-fetch-site', ['same-origin', 'same-site', 'cross-site', 'none']),
    hints: Object.fromEntries(
      ['purpose', 'sec-purpose', 'x-purpose', 'priority', 'cache-control', 'pragma']
        .filter(key => req.headers[key] !== undefined)
        .map(key => {
          const value = req.headers[key];
          const valid =
            key === 'priority'
              ? /^u=[0-7](?:, ?i)?$/u.test(value)
              : key === 'cache-control' || key === 'pragma'
                ? ['no-cache', 'no-store', 'max-age=0'].includes(value)
                : ['prefetch', 'preview', 'prerender', 'prefetch;prerender', 'prefetch;anonymous-client-ip'].includes(
                    value
                  );
          return [key, valid ? value : '<unrecognized>'];
        })
    )
  };
}

export function fixtureStatic(profile, directory) {
  const requests = [],
    responses = [];
  let sequence = 0;
  if (profile.traceDocuments && (!profile.traceStaticRequests || !profile.traceRequestContext))
    throw new Error('Document trace requires static context tracing');
  if (![undefined, false, true].includes(profile.traceNative404) || (profile.traceNative404 && !profile.traceDocuments))
    throw new Error('Native404 MIME tracing requires document tracing');
  if (![undefined, 0, 500].includes(profile.rootResponseDelayMs)) throw new Error('Invalid root response delay');
  const prefix = randomUUID();
  const documents = fixtureDocuments(profile.traceDocuments === true, profile.staticStage);
  if (profile.traceRequestContext && !/^(?:naive|antd|test)$/u.test(profile.staticStage ?? ''))
    throw new Error('Invalid static diagnostic stage');
  const summary = () => ({
    ...(profile.traceStaticRequests ? { staticRequests: requests, staticResponses: responses } : {}),
    ...documents.summary()
  });
  const digest = body => createHash('sha256').update(body).digest('hex');
  async function serve(req, res, url) {
    const context = profile.traceRequestContext
      ? staticRequestContext(req, url.pathname, profile.staticStage, ++sequence)
      : undefined;
    if (profile.traceDocuments) {
      context.requestId = prefix + '-' + context.sequence;
      res.setHeader('server-timing', 'nds;desc="' + context.requestId + '"');
    }
    if (profile.traceStaticRequests && requests.length < 256) requests.push(url.pathname);
    const record = data => {
      if (profile.traceStaticRequests && responses.length < 256)
        responses.push({ path: url.pathname, ...data, ...(context ? { request: context } : {}) });
    };
    try {
      const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(directory + path.sep)) return res.writeHead(403).end();
      const original = await readFile(file);
      const injected =
        profile.traceDocuments && ['/', '/index.html'].includes(url.pathname)
          ? documents.instrument(original)
          : { body: original };
      const body = injected.body;
      if (url.pathname === '/' && profile.rootResponseDelayMs)
        await new Promise(resolve => setTimeout(resolve, profile.rootResponseDelayMs));
      const bodySentMs = Math.round(performance.now());
      res.writeHead(200, {
        'content-type':
          { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html' }[
            path.extname(file)
          ] ?? 'application/octet-stream',
        'cache-control': 'no-store',
        ...(profile.staticConnectionClose ? { connection: 'close' } : {})
      });
      record({
        status: res.statusCode,
        sha256: digest(body),
        ...(injected.documentId
          ? {
              documentId: injected.documentId,
              originalSha256: digest(original),
              bodySentMs,
              rootResponseDelayMs: profile.rootResponseDelayMs ?? 0
            }
          : {})
      });
      res.end(body);
    } catch (error) {
      const nativeMarker =
        profile.traceNative404 && error.code === 'ENOENT' && !res.headersSent ? randomUUID() : undefined;
      if (!res.headersSent)
        res.writeHead(error.code === 'ENOENT' ? 404 : 500, {
          'content-type': nativeMarker ? 'application/x-nds-' + nativeMarker : 'text/plain',
          'cache-control': 'no-store'
        });
      record({
        status: res.statusCode,
        error: error.code ?? error.name,
        sha256: digest('Fixture failure'),
        ...(nativeMarker ? { nativeMarker } : {})
      });
      res.end('Fixture failure');
    }
  }
  return { serve, summary, handleDocument: documents.handle };
}
