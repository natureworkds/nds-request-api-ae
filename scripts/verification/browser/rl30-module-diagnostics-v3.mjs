// Diagnostic only: run after the original result and snapshot, never retry runChecks.
export async function observeRl30Module(frame, dependencies = []) {
  const target = frame.contentWindow;
  const doc = frame.contentDocument;
  const entry = Array.from(doc.scripts).find(script => script.type === 'module' && script.src);
  const resources = () =>
    target.performance
      .getEntriesByType('resource')
      .slice(0, 96)
      .map(row => ({
        path: new URL(row.name).pathname.slice(0, 256),
        type: row.initiatorType,
        duration: Math.round(row.duration),
        transferSize: row.transferSize,
        decodedBodySize: row.decodedBodySize
      }));
  const styles = () =>
    Array.from(doc.querySelectorAll('link[rel="stylesheet"]'))
      .slice(0, 32)
      .map(link => ({
        path: new URL(link.href).pathname,
        sheetPresent: !!link.sheet,
        disabled: link.disabled
      }));
  const result = { beforeChecks: typeof target.runChecks, resources: resources(), styles: styles() };
  if (!entry) return { ...result, status: 'missing-entry' };
  const url = new URL(entry.src);
  if (url.origin !== location.origin || !/^\/assets\/[^/]+\.js$/u.test(url.pathname))
    return { ...result, status: 'rejected-entry-location' };
  result.entry = url.pathname;
  async function inspect(url) {
    let timer, observation;
    try {
      // Use the child realm. If CSP forbids Function, record the refusal; never change CSP.
      const load = target.Function('url', 'return import(url)');
      observation = await Promise.race([
        load(url.href).then(
          () => ({ status: 'fulfilled' }),
          error => ({ status: 'rejected', error: String(error).slice(0, 512) })
        ),
        new Promise(resolve => {
          timer = setTimeout(() => resolve({ status: 'pending-after-3000ms' }), 3000);
        })
      ]);
    } catch (error) {
      observation = { status: 'observer-error', error: String(error).slice(0, 512) };
    } finally {
      clearTimeout(timer);
    }
    if (observation.status === 'rejected') {
      try {
        const response = await target.fetch(url.href, { cache: 'no-store', signal: target.AbortSignal.timeout(3000) });
        const bytes = await response.arrayBuffer();
        const digest = await target.crypto.subtle.digest('SHA-256', bytes);
        observation.entryFetch = {
          status: response.status,
          bytes: bytes.byteLength,
          sha256: Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join(''),
          contentType: response.headers.get('content-type'),
          cacheControl: response.headers.get('cache-control')
        };
      } catch (error) {
        observation.entryFetch = { error: String(error).slice(0, 512) };
      }
    }
    return observation;
  }
  const observation = await inspect(url);
  if (observation.status === 'rejected' && dependencies.length) {
    observation.dependencyProbes = [];
    for (const specifier of [...new Set(dependencies)].slice(0, 8)) {
      const dependency = new URL(specifier, url.href);
      if (dependency.origin !== url.origin || !/^\/assets\/[^/]+\.js$/u.test(dependency.pathname)) continue;
      observation.dependencyProbes.push({ entry: dependency.pathname, ...(await inspect(dependency)) });
    }
  }
  return { ...result, ...observation, afterChecks: typeof target.runChecks, stylesAfter: styles() };
}
