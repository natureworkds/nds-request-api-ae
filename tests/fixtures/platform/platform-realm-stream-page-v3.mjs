// Each iframe executes borrowStreams in its own realm and holds references to the parent's live handles.
export function counters(owner) {
  // Read the installed alpha.11 accounting without keeping a live reference in the report.
  const state = Reflect.get(owner, Symbol.for('nds-api.instance-state/1'));
  const origin = state.origins.get('backend');
  return {
    ...state.streams,
    disposables: state.disposables.size,
    activeRequests: state.active.size,
    retained: state.outstanding,
    sharedWork: state.sharedWork,
    originRetained: origin.outstanding,
    originControl: origin.controlOutstanding,
    inFlight: origin.queue.active,
    queued: origin.queue.waiting.length
  };
}

async function exercise(mode) {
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
  const domOnly = mode === 'removeDOM';
  const callbacksByFrame = { a: [], b: [] };
  const observe = name => value => callbacksByFrame[name].push(value);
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
    if (domOnly)
      Object.assign(snapshots[name], {
        frames: document.querySelectorAll('iframe').length,
        callbacks: structuredClone(callbacksByFrame),
        resources: counters(owner)
      });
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
  async function mount(name) {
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
    const consumer = w.sdk.borrowStreams(handles, domOnly ? observe(name) : undefined);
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
    let a = await mount('a'),
      b = await mount('b');
    const parent = mode === 'parentSubscribed' ? sdk.borrowStreams(handles) : undefined;
    const extra = parent ? [parent] : [];
    await Promise.all([events.connect(), socket.connect()]);
    await exchange('both', a.consumer, [a.consumer, b.consumer, ...extra]);
    await checkpoint('both', 1);
    if (domOnly) {
      a.frame.remove();
      a = null;
    } else await unmount(a);
    await exchange('only-b', b.consumer, [b.consumer, ...extra]);
    await checkpoint('afterA', 1);
    if (domOnly) {
      b.frame.remove();
      b = null;
      await new Promise(resolve => setTimeout(resolve, 1000));
      await checkpoint('noDOM', 1);
      check(snapshots.afterA.frames === 1 && snapshots.noDOM.frames === 0, 'iframe still mounted');
      // No parent subscription. Send a distinct marker on the original handles.
      await exchange('after-dom', socket, []);
      await new Promise(resolve => setTimeout(resolve, 250));
      await checkpoint('detachedDelivery', 1);
      check(snapshots.detachedDelivery.wire.wsReceived.at(-1) === 'after-dom', 'detached send missing on server');
      check(
        snapshots.detachedDelivery.resources.bytes > 0 && snapshots.detachedDelivery.resources.consumers > 0,
        'missing positive resource control'
      );
      for (const key of ['both', 'afterA', 'noDOM', 'detachedDelivery']) {
        const { connections, consumers } = snapshots[key].resources;
        check(connections === 2 && consumers === 6, key + ' subscription accounting');
      }
      for (const marks of Object.values(snapshots.detachedDelivery.callbacks))
        check(marks.join(',') === 'both,only-b,after-dom', 'detached WS callback observation changed');
      owner.destroy();
      await checkpoint('parentDestroyed', 0);
      check(owner.state === 'destroyed', 'owner still live');
      check(
        Object.values(snapshots.parentDestroyed.resources).every(v => v === 0),
        'resource accounting did not clear'
      );
      return { snapshots, observationMs: 1000, postSendObservationMs: 250 };
    }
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
  return {
    childrenOnly: await exercise('childrenOnly'),
    parentSubscribed: await exercise('parentSubscribed'),
    removeDOM: await exercise('removeDOM')
  };
}
