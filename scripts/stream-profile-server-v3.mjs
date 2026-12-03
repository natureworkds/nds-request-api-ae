/** Bounded synthetic data generation only; never imports SDK or records payloads/tickets. */
export function streamPressureFixture({ closeAudit = false, sendMeter = false, initialSseByte = true } = {}) {
  const counts = { receivedBinary: 0, receivedBytes: 0, sentFrames: 0, pauseAcks: 0, canaries: 0, sseEmissions: 0 };
  const closes = [];
  const frames = [];
  const paused = new Set();
  return {
    counts,
    closes,
    frames,
    sse(req, res) {
      res.profileCase = req.headers['x-profile-case'] ?? '';
      res.profileCursor = req.headers['last-event-id'] ?? null;
      if (initialSseByte) {
        // The two exact-length readers expect one LF in total. Record that byte for the later control acknowledgment.
        res.preSentLf = ['a', 'b'].includes(res.profileCase);
        res.write(res.preSentLf ? '\n' : ': ready\n\n');
        counts.initialSseWrites = (counts.initialSseWrites ?? 0) + 1;
      }
    },
    control(url, events) {
      if (url.pathname === '/control/ws-resume') {
        for (const client of paused) client._socket.resume();
        paused.clear();
        return { resumed: true };
      }
      if (url.pathname !== '/control/emit') return null;
      const mode = url.searchParams.get('mode');
      let text;
      if (mode === 'line-ok') text = 'data: ' + 'x'.repeat(65530) + '\n\n';
      else if (mode === 'line-over') text = 'data: ' + 'x'.repeat(65531) + '\n\n';
      else if (mode === 'message-ok' || mode === 'message-over') {
        const parts = [...Array(4).fill('x'.repeat(65530)), 'x'.repeat(mode === 'message-ok' ? 20 : 21)];
        text = parts.map(value => 'data: ' + value + '\n').join('') + '\n';
      } else if (mode === 'comments') text = ':keepalive\n'.repeat(10000) + 'data: alive\n\n';
      else if (mode === 'burst') text = Array.from({ length: 130 }, (_, i) => `data: ${i}\n\n`).join('');
      else if (mode === 'ordered-100')
        text = Array.from({ length: 100 }, (_, i) => 'data: ' + String(i).padEnd(128, 'x') + '\n\n').join('');
      else if (mode === 'twenty-ok' || mode === 'twenty-over') {
        const total = mode === 'twenty-ok' ? 262144 : 262145;
        text =
          Array.from({ length: 20 }, (_, i) => 'data: ' + 'a'.repeat(i < 19 ? 13000 : total - 19 * 13001) + '\n').join(
            ''
          ) + '\n';
      } else if (mode === 'one-lf') text = '\n';
      else if (mode === 'one-byte') text = 'x';
      else if (mode === 'marker') text = 'data: cross-protocol\n\n';
      else if (mode === 'redaction') text = 'data: raw-message:synthetic-secret\n\n';
      else if (mode === 'checkpoint90') text = 'id: 90\ndata: event-90\n\n';
      else if (mode === 'checkpoint100') text = 'id: 100\ndata: event-100\n\n';
      else if (mode === 'checkpoint-over') text = 'data: ' + 'x'.repeat(65) + '\n\n';
      else if (mode === 'checkpoint-replay') text = 'id: 91\ndata: event-91\n\nid: 100\ndata: event-100\n\n';
      else throw new Error('Unknown bounded SSE mode');
      let destinations = 0;
      for (const response of events)
        if (response.profileCase === url.searchParams.get('scenario') && !response.destroyed) {
          if (mode === 'checkpoint-replay' && response.profileCursor !== '90')
            throw new Error('Checkpoint replay requires Last-Event-ID 90');
          if (response.preSentLf && mode === 'one-lf') {
            response.preSentLf = false;
            counts.preSentLfAcknowledged = (counts.preSentLfAcknowledged ?? 0) + 1;
          } else {
            response.write(text);
          }
          destinations++;
        }
      counts.sseEmissions++;
      return { destinations, bytesPerDestination: Buffer.byteLength(text) };
    },
    socket(client) {
      client.once('close', (code, reason) => {
        paused.delete(client);
        if (closeAudit) closes.push({ code, reasonBytes: reason.byteLength });
      });
      client.on('message', (data, binary) => {
        counts.receivedBytes += data.byteLength;
        if (sendMeter && frames.length < 512) frames.push({ binary, bytes: data.byteLength });
        if (binary) {
          counts.receivedBinary++;
          return;
        }
        const text = data.toString();
        if (text === 'pause') {
          client._socket.pause();
          paused.add(client);
          counts.pauseAcks++;
          client.send('paused');
        } else if (text === 'budget:129' || text === 'budget:1') {
          // One immutable backing allocation at the peer; the browser receives independent native frames.
          const payload = Buffer.alloc(262144, 97),
            count = text === 'budget:129' ? 129 : 1;
          for (let i = 0; i < count; i++) {
            client.send(payload);
            counts.sentFrames++;
          }
        } else if (text === 'after-pressure') {
          counts.canaries++;
          client.send('after-pressure');
        } else if (text === 'redaction') {
          client.send('raw-message:synthetic-secret');
          counts.sentFrames++;
        } else if (text === 'network-close' && closeAudit) client.close(4000, 'fixture-network');
        else if (text === 'echo') client.send('echo');
        else if (text.startsWith('oversized:')) {
          const bytes = Number(text.slice(10));
          if (bytes !== 262145) throw new Error('Unexpected oversized input');
          client.send('x'.repeat(bytes));
          counts.sentFrames++;
        } else if (text.startsWith('burst:')) {
          const [, rawCount, rawBytes] = text.split(':');
          const count = Number(rawCount),
            bytes = Number(rawBytes);
          if (
            !Number.isSafeInteger(count) ||
            !Number.isSafeInteger(bytes) ||
            count < 1 ||
            count > 130 ||
            bytes < 1 ||
            bytes > 200000 ||
            count * bytes > 2000000
          )
            throw new Error('Unbounded fixture request');
          for (let i = 0; i < count; i++) {
            client.send(String(i).padStart(bytes, '0'));
            counts.sentFrames++;
          }
        } else if (sendMeter && data.byteLength <= 262144) return;
        else throw new Error('Unknown stream command');
      });
    }
  };
}
