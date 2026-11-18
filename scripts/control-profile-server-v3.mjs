import { randomUUID } from 'node:crypto';

/** Opt-in bounded failure/hold fixtures. Never retain raw credentials or ticket URLs. */
export function controlProfileFixture(json, tickets) {
  const held = new Map();
  const counts = { started: 0, completed: 0, cancelled: 0, peak: 0 };
  const issue = (res, connectionId) => {
    const ticket = randomUUID();
    tickets.set(ticket, connectionId);
    json(res, { ticket, expiresAt: new Date(Date.now() + 30000).toISOString() });
  };
  function retain(key, res, finish) {
    if (held.has(key) || held.size >= 16) throw new Error('Duplicate/unbounded fixture hold');
    counts.started++;
    const pending = { res, finish };
    held.set(key, pending);
    counts.peak = Math.max(counts.peak, held.size);
    res.once('close', () => {
      if (held.get(key) === pending) {
        held.delete(key);
        counts.cancelled++;
      }
    });
  }
  return {
    summary: () => ({ ...counts, active: held.size, keys: [...held.keys()].sort() }),
    control(url) {
      if (url.pathname !== '/control/handoff-release') return undefined;
      const key = url.searchParams.get('batch');
      const pending = held.get(key);
      if (!pending) return { released: false };
      held.delete(key);
      counts.completed++;
      pending.finish();
      return { released: true };
    },
    async handle(req, res, url, route) {
      if (route === '/events' && req.headers['x-profile-case']?.startsWith('handoff-')) {
        const key = req.headers['x-profile-case'];
        if (key.startsWith('handoff-invalid-')) json(res, { code: 'REJECTED' });
        else if (key.startsWith('handoff-empty-')) res.writeHead(204).end();
        else retain(key, res, () => json(res, { code: 'REJECTED' }));
        return true;
      }
      if (!route.startsWith('/ticket-')) return false;
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 4096) throw new Error('Fixture ticket body too large');
      }
      const body = JSON.parse(text);
      if (body.audience !== 'entry-profile' || typeof body.connectionId !== 'string')
        throw new Error('Invalid ticket fixture request');
      if (route === '/ticket-invalid') json(res, { ticket: '', expiresAt: 'invalid' });
      else if (route === '/ticket-reject') json(res, { code: 'REJECTED' }, 403);
      else if (route.startsWith('/ticket-hold/'))
        retain(route.slice('/ticket-hold/'.length), res, () => issue(res, body.connectionId));
      else throw new Error('Unknown control fixture route');
      return true;
    }
  };
}
