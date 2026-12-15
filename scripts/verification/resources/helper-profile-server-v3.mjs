import { createHash } from 'node:crypto';

/** In-memory protocol fixture only: no durable idempotency guarantee. */
export function helperProfileFixture(json) {
  const cache = new Map(),
    pending = new Set(),
    writes = [];
  let executions = 0;
  function respond(res, record, replayed) {
    res.setHeader('Idempotency-Replayed', String(replayed));
    json(res, { code: 500, data: { value: record.value }, authorized: true });
  }
  return {
    summary: () => ({ active: pending.size, executions, writes }),
    release(batch) {
      for (const entry of pending) if (entry.record.value === batch) respond(entry.res, entry.record, false);
    },
    async write(req, res) {
      let input = '';
      for await (const chunk of req) input += chunk;
      const body = JSON.parse(input),
        key = req.headers['idempotency-key'];
      if (typeof key !== 'string') return json(res, { code: 'REJECTED' }, 400);
      const digest = createHash('sha256').update(JSON.stringify(body)).digest('hex');
      const previous = cache.get(key);
      writes.push({ key, digest, replayed: !!previous, lost: !previous && body.value === 'lost' });
      if (previous) {
        if (previous.digest !== digest) return json(res, { code: 'REJECTED' }, 409);
        return respond(res, previous, true);
      }
      const record = { digest, value: body.value };
      cache.set(key, record);
      executions++;
      if (body.value === 'lost') {
        // A no-header disconnect did not reliably produce a caller-visible failure.
        // Deliver headers first, then truncate the declared body deterministically.
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': '10000' });
        res.write('{"code":');
        res.flushHeaders();
        const timer = setTimeout(() => res.destroy(), 100);
        res.once('close', () => clearTimeout(timer));
        return;
      }
      const entry = { res, record };
      pending.add(entry);
      res.once('close', () => pending.delete(entry));
    }
  };
}
