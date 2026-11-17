/** Finite local protocol evidence, not a production transaction/idempotency store. */
export function retryStateFixture(json) {
  const attempts = new Map();
  const effects = { get: 0, post: 0 };
  return {
    summary: () => ({ attempts: Object.fromEntries(attempts), effects: { ...effects } }),
    handle(req, res, url, route) {
      const label = route === '/echo' ? url.searchParams.get('label') : req.headers['x-profile-case'];
      const allowed =
        route === '/echo' ? /^rl26-(retry|raw)-[0-2]$/u : route === '/write' ? /^rl26-write-[0-2]$/u : null;
      if (!allowed || typeof label !== 'string' || !allowed.test(label)) return false;
      const count = (attempts.get(label) ?? 0) + 1;
      attempts.set(label, count);
      if (route === '/write') effects.post++;
      else effects.get++;
      // The toy effect deliberately occurs before returning an error response.
      json(res, { code: 'REJECTED' }, 503);
      return true;
    }
  };
}
