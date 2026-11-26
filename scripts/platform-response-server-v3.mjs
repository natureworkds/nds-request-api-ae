export const responseBytes = Buffer.from([0, 255, 128, 13, 10, 97, 0, 42]);
const item = { id: 'item-1', name: 'first', note: null };
const items = [item, { id: 'item-2', name: 'second' }, { id: 'item-3', name: 'third', note: 'present' }];
const page = { code: 200, rows: items.slice(0, 2), total: items.length };
export function responseProtocol(requests) {
  let active = 0;
  return {
    get active() {
      return active;
    },
    handle(req, res, url) {
      if (!url.pathname.startsWith('/api/')) return false;
      active++;
      res.once('close', () => active--);
      requests.push({ method: req.method, path: url.pathname, query: [...url.searchParams] });
      const json = (body, status = 200) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (req.method !== 'GET') {
        res.writeHead(405).end();
        return true;
      }
      if (url.pathname === '/api/items') {
        const current = Number(url.searchParams.get('page'));
        const size = Number(url.searchParams.get('pageSize') ?? 2);
        res.setHeader('x-response-case', 'page');
        json({ ...page, rows: items.slice((current - 1) * size, (current - 1) * size + size) });
      } else if (url.pathname.startsWith('/api/files/')) {
        const id = decodeURIComponent(url.pathname.slice('/api/files/'.length));
        if (id === 'missing') json({ code: 'NOT_FOUND', message: 'File missing' }, 404);
        else {
          if (id !== 'résumé 01') {
            res.writeHead(400).end();
            return true;
          }
          res.writeHead(200, {
            'content-type': 'application/octet-stream',
            'content-disposition': "attachment; filename*=UTF-8''%E6%8A%A5%E8%A1%A8.bin"
          });
          res.end(responseBytes);
        }
      } else if (url.pathname === '/api/empty') {
        res.writeHead(204).end();
      } else if (url.pathname === '/api/result') {
        json(
          url.searchParams.get('mode') === 'one' ? { id: 'created', name: 'created' } : page,
          url.searchParams.get('mode') === 'one' ? 201 : 200
        );
      } else if (url.pathname === '/api/items/missing') json({ code: 'NOT_FOUND', message: 'Item missing' }, 404);
      else {
        res.writeHead(404).end();
      }
      return true;
    }
  };
}
