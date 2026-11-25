// Each iframe executes borrowStreams in its own realm and holds references to the parent's live handles.
async function exercise(keepParentConsumer) {
  const sdk = window.sdk;
  const check = (value, message) => {
    if (!value) throw new Error(message);
  };
  const state = () => fetch('/stream-state').then(r => r.json());
  const baseline = await state();
  const owner = await sdk.makeInstance('parent');
  const handles = sdk.createOwnedStreams(owner);
  const { events, socket } = handles;
  const snapshots = {};
  async function checkpoint(name, active) {
    const deadline = performance.now() + 4000;
    let wire;
    do {
      wire = await state();
      if (
        wire.active.sse === active &&
        wire.active.ws === active &&
        (active || wire.wsClose.length === baseline.wsClose.length + 1)
      )
        break;
      await new Promise(r => setTimeout(r, 25));
    } while (performance.now() < deadline);
    snapshots[name] = { wire, states: [events.state, socket.state], owner: owner.state };
    check(wire.active.sse === active && wire.active.ws === active, name + ' connection count');
    check(
      ['eventGets', 'ticketPosts', 'upgrades'].every(k => wire[k] === baseline[k] + 1),
      name + ' unexpected connection'
    );
    check(
      [events.state, socket.state].every(s => s === (active ? 'open' : 'closed')),
      name + ' handle states'
    );
  }
  async function mount() {
    const frame = document.createElement('iframe');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = '/child';
    document.body.append(frame);
    await loaded;
    const w = frame.contentWindow;
    check(
      w.location.origin === location.origin && w.Object !== Object && w.sdk.borrowStreams !== sdk.borrowStreams,
      'separate same-origin realms'
    );
    const consumer = w.sdk.borrowStreams(handles);
    return { frame, consumer };
  }
  async function exchange(mark, sender, consumers) {
    const waits = consumers.map(async c => {
      const [event, msg] = await Promise.all([c.nextEvent(), c.nextMessage()]);
      check(!event.done && event.value.data === mark && !msg.done && msg.value === mark, 'wrong delivery ' + mark);
    });
    await Promise.all([
      fetch('/stream-emit?mark=' + mark, { method: 'POST' }).then(r => check(r.ok, 'emit ' + mark)),
      sender.send(mark),
      ...waits
    ]);
  }
  async function unmount({ consumer, frame }) {
    await consumer.release();
    check((await consumer.nextEvent()).done && (await consumer.nextMessage()).done, 'released iterator revived');
    frame.remove();
  }
  try {
    const a = await mount(),
      b = await mount();
    const parent = keepParentConsumer ? sdk.borrowStreams(handles) : undefined;
    const extra = parent ? [parent] : [];
    await Promise.all([events.connect(), socket.connect()]);
    await exchange('both', a.consumer, [a.consumer, b.consumer, ...extra]);
    await checkpoint('both', 1);
    await unmount(a);
    await exchange('only-b', b.consumer, [b.consumer, ...extra]);
    await checkpoint('afterA', 1);
    await unmount(b);
    if (parent) {
      await checkpoint('parentOnly', 1);
      await exchange('owner-again', parent, [parent]);
      await parent.release();
    }
    await checkpoint('lastReleased', 0);
    const callbacks = {
      a: [...a.consumer.callbacks],
      b: [...b.consumer.callbacks],
      parent: parent ? [...parent.callbacks] : []
    };
    check(
      JSON.stringify(callbacks) ===
        JSON.stringify({ a: ['both'], b: ['both', 'only-b'], parent: parent ? ['both', 'only-b', 'owner-again'] : [] }),
      'callback isolation'
    );
    check(owner.state === 'ready', 'handle close destroyed owner');
    return { snapshots, callbacks };
  } finally {
    events.close();
    socket.close();
    owner.destroy();
  }
}

export async function run() {
  return { childrenOnly: await exercise(false), parentSubscribed: await exercise(true) };
}
