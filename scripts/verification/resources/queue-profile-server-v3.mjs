/** Fixed nine labels; real first503/second200 responses, never an SDK scheduler. */
export function queueProfileFixture(json) {
  const attempts = new Map();
  return {
    summary: () => Object.fromEntries(attempts),
    handle(req, res, url, route) {
      const label = url.searchParams.get('label');
      if (route !== '/echo' || !/^rl(05|07|deadline)-[0-2]$/u.test(label ?? '')) return false;
      const count = (attempts.get(label) ?? 0) + 1;
      attempts.set(label, count);
      if (count === 1) json(res, { code: 'REJECTED' }, 503);
      else json(res, { code: 500, data: { value: label }, authorized: !!req.headers.authorization });
      return true;
    }
  };
}
