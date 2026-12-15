import { counters } from './streams.js';

// The parent keeps result records only. Removing the iframe does not call abort/release/destroy.
export async function exercise(withChildSignal, parentCaller = false) {
  const sdk = window.sdk;
  const check = (ok, label) => {
    if (!ok) throw new Error(label);
  };
  const until = async (test, label) => {
    for (let i = 0; i < 200; i++) {
      if (await test()) return;
      await new Promise(r => setTimeout(r, 20));
    }
    throw new Error(label);
  };
  const observe = () => fetch('/counts').then(r => r.json());
  const baseline = (await observe()).requests.length;
  let owner;
  const directOwnerSignal = new URLSearchParams(location.search).has('direct-owner-signal');
  const nativeFetch = window.fetch;
  const observedSignals = [];
  window.fetch = function (input, options) {
    if (input instanceof Request && new URL(input.url).pathname.endsWith('/hold'))
      observedSignals.push({ url: input.url, signal: new WeakRef(input.signal) });
    if (directOwnerSignal && input instanceof Request && new URL(input.url).pathname.endsWith('/hold')) {
      input = new Request(input, {
        signal: Reflect.get(owner, Symbol.for('nds-api.instance-state/1')).controller.signal
      });
    }
    return nativeFetch.call(this, input, options);
  };
  owner = await sdk.makeInstance('parent');
  const outcomes = {};
  const snapshots = {};
  window.httpDomDiagnostics = { withChildSignal, directOwnerSignal, snapshots, outcomes };
  const prefix = withChildSignal ? 'child-signal-' : 'no-signal-';
  async function mount() {
    const frame = document.createElement('iframe');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = '/child';
    document.body.append(frame);
    await loaded;
    const w = frame.contentWindow;
    check(w.Object !== Object && w.sdk.pending !== sdk.pending, 'separate realm');
    return { frame, sdk: w.sdk, signal: withChildSignal ? new w.AbortController().signal : undefined };
  }
  function start(child, label) {
    (parentCaller ? sdk : child.sdk).pending(owner, prefix + label, child.signal).then(
      body => {
        outcomes[label] = { body };
      },
      error => {
        outcomes[label] = { error: sdk.describe(error) };
      }
    );
  }
  async function checkpoint(label) {
    snapshots[label] = {
      wire: await observe(),
      resources: counters(owner),
      outcomes: structuredClone(outcomes),
      owner: owner.state,
      iframes: document.querySelectorAll('iframe').length
    };
  }
  let a, b;
  try {
    a = await mount();
    b = await mount();
    start(a, 'complete');
    start(a, 'a');
    start(b, 'b');
    await until(async () => (await observe()).active.length === 3, 'three actual holds');
    await checkpoint('both');
    a.frame.remove();
    a = null;
    await new Promise(r => setTimeout(r, 1000));
    await checkpoint('afterA');
    check((await observe()).active.length === 3 && !Object.keys(outcomes).length, 'DOM removal cancelled A');
    const echo = await b.sdk.read(owner, 'brother-' + prefix);
    check(echo.label === 'brother-' + prefix && echo.status === 200, 'B generated echo failed');
    const done = await fetch('/finish-hold?batch=' + prefix + 'complete', { method: 'POST' });
    check(done.ok, 'release A response');
    await until(() => outcomes.complete, 'removed A did not observe response');
    check(outcomes.complete.body.data.value === prefix + 'complete', 'removed A wrong body');
    await until(async () => (await observe()).active.length === 2, 'completed hold still active');
    await checkpoint('removedACompleted');
    b.frame.remove();
    b = null;
    await new Promise(r => setTimeout(r, 1000));
    await checkpoint('noDOM');
    check((await observe()).active.length === 2 && !outcomes.a && !outcomes.b, 'DOM removal cancelled remaining HTTP');
    window.httpDomDiagnostics.destroyStep = 'calling destroy';
    owner.destroy();
    window.httpDomDiagnostics.destroyStep = 'destroy returned';
    window.httpDomDiagnostics.afterDestroy = {
      resources: counters(owner),
      transports: observedSignals.map(row => ({
        label: new URL(row.url).searchParams.get('batch'),
        aborted: row.signal.deref()?.aborted
      }))
    };
    await until(() => Object.values(counters(owner)).every(v => v === 0), 'destroy left SDK resources');
    window.httpDomDiagnostics.destroyStep = 'SDK resources zero';
    await checkpoint('destroyedResources');
    await until(() => outcomes.a && outcomes.b, 'destroy did not settle promises');
    await until(
      async () => !(await observe()).active.length && Object.values(counters(owner)).every(v => v === 0),
      'destroy left resources'
    );
    await checkpoint('parentDestroyed');
    for (const key of ['a', 'b']) check(outcomes[key].error.code === 'API_ABORTED', 'destroy error code');
    const wire = (await observe()).requests.slice(baseline);
    check(wire.length === 4 && wire.every(r => r.path.startsWith('/api/parent/')), 'wrong owner or retry');
    return { withChildSignal, observationMs: 1000, snapshots, wire, outcomes };
  } finally {
    owner.destroy();
    const internal = Reflect.get(owner, Symbol.for('nds-api.instance-state/1'));
    window.httpDomDiagnostics.final = {
      transports: observedSignals.map(row => ({
        label: new URL(row.url).searchParams.get('batch'),
        aborted: row.signal.deref()?.aborted
      })),
      resources: counters(owner),
      destroyed: internal.destroyed,
      signals: [...internal.active].map(controller => ({
        aborted: controller.signal.aborted,
        reason: controller.signal.reason?.errorCode
      }))
    };
    window.fetch = nativeFetch;
    a?.frame.remove();
    b?.frame.remove();
  }
}
export async function run() {
  return { noSignal: await exercise(false), childSignal: await exercise(true) };
}
