/** Native transport control only: never imports or substitutes SDK behavior. */
export async function nativeWsPressureCycle(options) {
  const { mode, closeOwner } = options;
  const sockets = [];
  const started = performance.now();
  let stage = 'start',
    completed = 0;
  const receive = ['receive', 'combined', 'combined-drained'].includes(mode);
  const transmit = ['send', 'paused-send', 'combined', 'combined-drained'].includes(mode);
  const pause = ['paused-send', 'combined', 'combined-drained'].includes(mode);
  const drain = mode === 'combined-drained';
  const state = async () => (await fetch('/state')).json();
  async function open() {
    const connectionId = crypto.randomUUID();
    const { ticket } = await (
      await fetch('/ticket', {
        method: 'POST',
        body: JSON.stringify({ connectionId })
      })
    ).json();
    const socket = new WebSocket(
      location.origin.replace('http:', 'ws:') + '/socket?ticket=' + ticket + '&connectionId=' + connectionId
    );
    sockets.push(socket);
    socket.binaryType = 'arraybuffer';
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Native handshake timeout')), 5000);
      socket.onopen = () => {
        clearTimeout(timer);
        completed++;
        resolve();
      };
      socket.onerror = () => {
        clearTimeout(timer);
        reject(Error('Native WebSocket error'));
      };
    });
    return socket;
  }
  async function closeAll() {
    await Promise.all(
      sockets.splice(0).map(
        socket =>
          new Promise((resolve, reject) => {
            if (socket.readyState === WebSocket.CLOSED) return resolve();
            const timer = setTimeout(() => reject(Error('Native close timeout')), 5000);
            socket.onclose = () => {
              clearTimeout(timer);
              resolve();
            };
            if (closeOwner === 'server' && socket.readyState === WebSocket.OPEN) socket.send('diagnostic-close');
            else socket.close();
          })
      )
    );
  }
  async function command(socket, message, count) {
    await new Promise((resolve, reject) => {
      let received = 0;
      const timer = setTimeout(() => reject(Error('Native receive timeout')), 5000);
      socket.onmessage = () => {
        if (++received === count) {
          clearTimeout(timer);
          resolve();
        }
      };
      socket.send(message);
    });
  }
  try {
    for (const count of [15, 5]) {
      for (let i = 0; i < count; i++) {
        stage = 'occupancy-' + count + '-' + i;
        await open();
      }
      stage = 'close-occupancy-' + count;
      await closeAll();
    }
    const commands = [
      ['burst:130:8', 130],
      ['burst:7:200000', 7],
      ['oversized:262145', 1]
    ];
    for (let index = 0; index < 6; index++) {
      stage = 'open-data-' + index;
      const socket = await open();
      if (index < 3 && receive) {
        stage = 'receive-' + index;
        await command(socket, ...commands[index]);
      }
      if (index === 3 && transmit) {
        stage = 'transmit';
        const before = (await state()).receivedBinary;
        if (pause) {
          await command(socket, 'pause', 1);
        }
        for (let i = 0; i < 4; i++) socket.send(new Uint8Array(262144));
        if (drain) {
          const end = performance.now() + 5000;
          while ((await state()).receivedBinary < before + 4 || socket.bufferedAmount) {
            if (performance.now() >= end) throw Error('Native drain timeout');
            await new Promise(resolve => setTimeout(resolve, 10));
          }
        }
      }
      stage = 'close-data-' + index;
      await closeAll();
    }
    return { ok: true, completed, stage, elapsedMs: performance.now() - started };
  } catch (error) {
    return { ok: false, completed, stage, message: error.message, elapsedMs: performance.now() - started };
  } finally {
    for (const socket of sockets) if (socket.readyState < WebSocket.CLOSING) socket.close();
  }
}
