import { counters } from './streams.js';

async function exercise(releaseAll) {
  const sdk = window.sdk;
  const check = (ok, label) => {
    if (!ok) throw new Error(label);
  };
  const until = async (test, label) => {
    for (let i = 0; i < 300; i++) {
      if (await test()) return;
      await new Promise(r => setTimeout(r, 10));
    }
    throw new Error(label);
  };
  const wire = () => fetch('/stream-state').then(r => r.json());
  const baseline = await wire();
  const owner = await sdk.makeInstance('parent');
  const handles = sdk.createOwnedStreams(owner, true);
  const { events, socket } = handles;
  const errors = [];
  const dispose = [
    events.onError(e => errors.push(sdk.describe(e))),
    socket.onError(e => errors.push(sdk.describe(e)))
  ];
  const snapshots = {};
  const frames = [];
  const consumers = [];
  async function snapshot(name) {
    snapshots[name] = {
      wire: await wire(),
      states: [events.state, socket.state],
      resources: counters(owner),
      owner: owner.state
    };
  }
  async function mount() {
    const f = document.createElement('iframe');
    const loaded = new Promise(resolve => f.addEventListener('load', resolve, { once: true }));
    f.src = '/child';
    document.body.append(f);
    await loaded;
    check(f.contentWindow.sdk.borrowStreams !== sdk.borrowStreams, 'separate child module');
    frames.push(f);
    const c = f.contentWindow.sdk.borrowStreams(handles);
    consumers.push(c);
    return c;
  }
  async function deliver(mark, receivers, sender) {
    const waits = receivers.map(async c => {
      const [e, m] = await Promise.all([c.nextEvent(), c.nextMessage()]);
      check(!e.done && e.value.data === mark && !m.done && m.value === mark, 'lost message ' + mark);
    });
    await Promise.all([fetch('/stream-emit?mark=' + mark, { method: 'POST' }), sender.send(mark), ...waits]);
  }
  try {
    const a = await mount(),
      b = await mount();
    await Promise.all([events.connect(), socket.connect()]);
    await deliver('both', [a, b], a);
    await snapshot('initial');
    await fetch('/stream-drop', { method: 'POST' });
    await until(
      () => events.state === 'reconnecting' && socket.state === 'reconnecting',
      'reconnecting state not observed'
    );
    await snapshot('retryDelay');
    await a.release();
    frames[0].remove();
    if (releaseAll) {
      await b.release();
      frames[1].remove();
    }
    await snapshot('afterUnmount');
    if (!releaseAll) {
      await until(
        async () =>
          events.state === 'open' && socket.state === 'open' && (await wire()).upgrades === baseline.upgrades + 2,
        'new connection not ready'
      );
      await deliver('only-b', [b], b);
      await snapshot('recovered');
      check(a.callbacks.join(',') === 'both' && b.callbacks.join(',') === 'both,only-b', 'borrower callbacks');
      await b.release();
      frames[1].remove();
    }
    await until(async () => {
      const w = await wire();
      return w.active.sse === 0 && w.active.ws === 0;
    }, 'wire not closed');
    await new Promise(r => setTimeout(r, 1000));
    await snapshot('lastReleased');
    const w = snapshots.lastReleased.wire;
    const count = releaseAll ? 1 : 2;
    check(
      ['eventGets', 'ticketPosts', 'upgrades'].every(k => w[k] === baseline[k] + count),
      'unexpected reconnection count'
    );
    check(events.state === 'closed' && socket.state === 'closed', 'closed handle revived');
    // Diagnostic onError listeners are released separately from data consumers.
    for (const off of dispose) off();
    owner.destroy();
    await until(() => Object.values(counters(owner)).every(v => v === 0), 'resource leak');
    await snapshot('destroyed');
    return { releaseAll, snapshots, errors, callbacks: { a: [...a.callbacks], b: [...b.callbacks] } };
  } finally {
    for (const c of consumers) await c.release();
    for (const f of frames) f.remove();
    for (const off of dispose) off();
    owner.destroy();
  }
}
export async function run() {
  return { oneBorrower: await exercise(false), allBorrowers: await exercise(true) };
}
