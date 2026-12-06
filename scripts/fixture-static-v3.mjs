import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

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
    site: select('sec-fetch-site', ['same-origin', 'same-site', 'cross-site', 'none'])
  };
}

export function fixtureStatic(profile, directory) {
  const requests = [],
    responses = [];
  let sequence = 0;
  if (profile.traceRequestContext && !/^(?:naive|antd|test)$/u.test(profile.staticStage ?? ''))
    throw new Error('Invalid static diagnostic stage');
  const summary = () => (profile.traceStaticRequests ? { staticRequests: requests, staticResponses: responses } : {});
  const digest = body => createHash('sha256').update(body).digest('hex');
  async function serve(req, res, url) {
    const context = profile.traceRequestContext
      ? staticRequestContext(req, url.pathname, profile.staticStage, ++sequence)
      : undefined;
    if (profile.traceStaticRequests && requests.length < 256) requests.push(url.pathname);
    const record = data => {
      if (profile.traceStaticRequests && responses.length < 256)
        responses.push({ path: url.pathname, ...data, ...(context ? { request: context } : {}) });
    };
    try {
      const file = path.resolve(directory, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(directory + path.sep)) return res.writeHead(403).end();
      const body = await readFile(file);
      res.writeHead(200, {
        'content-type':
          { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html' }[
            path.extname(file)
          ] ?? 'application/octet-stream',
        'cache-control': 'no-store',
        ...(profile.staticConnectionClose ? { connection: 'close' } : {})
      });
      record({ status: res.statusCode, sha256: digest(body) });
      res.end(body);
    } catch (error) {
      if (!res.headersSent)
        res.writeHead(error.code === 'ENOENT' ? 404 : 500, {
          'content-type': 'text/plain',
          'cache-control': 'no-store'
        });
      record({ status: res.statusCode, error: error.code ?? error.name, sha256: digest('Fixture failure') });
      res.end('Fixture failure');
    }
  }
  return { serve, summary };
}
