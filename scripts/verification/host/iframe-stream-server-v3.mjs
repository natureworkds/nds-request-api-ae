import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

// A loopback-only protocol fixture. Evidence records application markers and counts, never tickets.
export function createStreamFixture() {
  const sse = new Set();
  const ws = new WebSocketServer({ noServer: true });
  const tickets = new Map();
  let holdNext;
  const pendingTickets = new Set();
  const ticketAudit = { held: 0, disconnected: 0, released: 0 };

  const wire = { eventGets: 0, ticketPosts: 0, upgrades: 0, sseSent: [], wsReceived: [], wsClose: [] };
  const snapshot = () =>
    structuredClone({
      ...wire,
      active: { sse: sse.size, ws: ws.clients.size },
      ticketAudit,
      pendingTickets: pendingTickets.size
    });
  const owner = '/api/parent/';
  function handle(req, res, url) {
    if (url.pathname === '/stream-state') {
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify(snapshot()));
    } else if (url.pathname === '/ticket-arm' && req.method === 'POST') {
      holdNext = url.searchParams.get('stage');
      if (!['headers', 'body'].includes(holdNext)) return res.writeHead(400).end();
      res.end();
    } else if (url.pathname === '/ticket-release' && req.method === 'POST') {
      for (const release of pendingTickets) release();
      pendingTickets.clear();
      res.end();
    } else if (url.pathname === '/stream-drop' && req.method === 'POST') {
      for (const client of sse) client.end();
      for (const client of ws.clients) client.close(4000, 'transient');
      res.end();
    } else if (url.pathname === '/stream-emit' && req.method === 'POST') {
      const mark = url.searchParams.get('mark');
      if (!['both', 'only-b', 'owner-again', 'after-dom'].includes(mark)) res.writeHead(400).end();
      else {
        for (const client of sse) client.write('data: ' + mark + '\n\n');
        wire.sseSent.push(mark);
        res.end();
      }
    } else if (url.pathname === owner + 'events' && req.method === 'GET') {
      wire.eventGets++;
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      sse.add(res);
      res.once('close', () => sse.delete(res));
      res.write(': ready\n\n');
    } else if (url.pathname === owner + 'ticket' && req.method === 'POST') {
      wire.ticketPosts++;
      let body = '';
      req.on('data', chunk => {
        body += chunk;
      });
      req.on('end', () => {
        let input;
        try {
          input = JSON.parse(body);
        } catch {
          return res.writeHead(400).end();
        }
        if (input?.audience !== 'iframe-stream' || typeof input.connectionId !== 'string')
          return res.writeHead(400).end();
        const ticket = randomUUID();
        tickets.set(ticket, input.connectionId);
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        const text = JSON.stringify({ ticket, expiresAt: new Date(Date.now() + 30000).toISOString() });
        if (holdNext) {
          const stage = holdNext;
          holdNext = undefined;
          ticketAudit.held++;
          res.once('close', () => {
            if (!res.writableFinished) {
              ticketAudit.disconnected++;
              tickets.delete(ticket);
            }
          });
          if (stage === 'body') res.write(text.slice(0, 12));
          pendingTickets.add(() => {
            ticketAudit.released++;
            res.end(stage === 'body' ? text.slice(12) : text);
          });
        } else res.end(text);
      });
    } else return false;
    return true;
  }
  function upgrade(req, socket, head) {
    const url = new URL(req.url, 'http://127.0.0.1');
    const ticket = url.searchParams.get('ticket');
    if (
      url.pathname !== owner + 'socket' ||
      !tickets.has(ticket) ||
      tickets.get(ticket) !== url.searchParams.get('connectionId')
    )
      return socket.destroy();
    tickets.delete(ticket);
    ws.handleUpgrade(req, socket, head, client => {
      wire.upgrades++;
      client.on('message', data => {
        const value = data.toString();
        wire.wsReceived.push(value);
        client.send(value);
      });
      client.on('close', code => wire.wsClose.push(code));
    });
  }
  function close() {
    for (const client of ws.clients) client.terminate();
    ws.close();
  }
  return { handle, upgrade, snapshot, close };
}
