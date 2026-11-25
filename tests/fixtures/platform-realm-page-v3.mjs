// Executed in the top-level page. Each iframe imports its own copy of the installed bundle.
export async function run() {
  const parent = window.sdk;
  const check = (ok, label) => {
    if (!ok) throw new Error(label);
  };
  const errors = {};
  async function rejects(label, action, code) {
    try {
      await action();
    } catch (error) {
      errors[label] = parent.describe(error);
      check(errors[label].code === code, label + ': ' + JSON.stringify(errors[label]));
      return;
    }
    throw new Error(label + ' unexpectedly succeeded');
  }
  async function mount(owner) {
    const element = document.createElement('iframe');
    const loaded = new Promise(resolve => element.addEventListener('load', resolve, { once: true }));
    element.src = '/child';
    document.body.append(element);
    await loaded;
    const win = element.contentWindow;
    check(
      win.location.origin === location.origin && win.Object !== Object && win.sdk.bind !== parent.bind,
      'separate same-origin realm'
    );
    const privateOwner = await win.sdk.makeInstance(owner);
    const controller = new win.AbortController();
    return { element, sdk: win.sdk, privateOwner, controller };
  }
  const shared = await parent.makeInstance('parent');
  const a = await mount('a'),
    b = await mount('b');
  const defaults = () => [parent, a.sdk, b.sdk].map(s => s.defaultState());
  check(
    defaults().every(s => s === 'uninitialized'),
    'default initialized before run'
  );
  const calls = {};
  async function read(label, fn) {
    const result = await fn;
    check(result.status === 200 && result.label === label, label);
    calls[label] = result;
  }
  const observed = () => fetch('/counts').then(r => r.json());
  await read('child-uses-parent', a.sdk.read(shared, 'child-uses-parent'));
  await read('parent-uses-child', parent.read(a.privateOwner, 'parent-uses-child'));
  const stale = parent.bind(a.privateOwner);
  const pendingA = rejects('borrowerAborted', () => a.sdk.pending(shared, 'a', a.controller.signal), 'API_ABORTED');
  const pendingOwned = rejects('ownedAborted', () => parent.pending(a.privateOwner, 'owned'), 'API_ABORTED');
  const pendingB = b.sdk.pending(shared, 'b', b.controller.signal);
  for (let i = 0; i < 200 && (await observed()).active.length < 3; i++) await new Promise(r => setTimeout(r, 20));
  check((await observed()).active.length === 3, 'three in-flight requests required');
  // Host explicitly tears down borrower work and its private owner before removing the browsing context.
  a.controller.abort();
  a.privateOwner.destroy();
  await Promise.all([pendingA, pendingOwned]);
  a.element.remove();
  await rejects('staleGenerated', () => stale.echo({ label: 'unexpected-stale' }), 'API_INSTANCE_DESTROYED');
  // Socket close notification may follow the rejected promises.
  for (let i = 0; i < 200 && (await observed()).active.length > 1; i++) await new Promise(r => setTimeout(r, 20));
  const afterA = await observed();
  check(afterA.active.length === 1, 'unmounted work still active on server');
  check(afterA.active.includes('b') && shared.state === 'ready', 'sibling hold or parent owner lost');
  await fetch('/finish-b', { method: 'POST' });
  await pendingB;
  await read('sibling-after-unmount', b.sdk.read(shared, 'sibling-after-unmount'));
  const fresh = await mount('fresh');
  check(fresh.privateOwner.id !== a.privateOwner.id, 'remount reused instance');
  await read('remounted', parent.read(fresh.privateOwner, 'remounted'));
  const beforeInvalid = (await observed()).requests.length;
  let cloneError;
  try {
    structuredClone(shared);
  } catch (error) {
    cloneError = error.name;
  }
  check(cloneError === 'DataCloneError', 'native live instance clone');
  let messageError;
  try {
    fresh.element.contentWindow.postMessage(shared, location.origin);
  } catch (error) {
    messageError = error.name;
  }
  check(messageError === 'DataCloneError', 'native live instance postMessage');
  await rejects(
    'serializedDescriptor',
    () => fresh.sdk.bind(structuredClone({ id: shared.id, runtimeProtocol: 1 })),
    'API_INSTANCE_INVALID'
  );
  await rejects('noDefault', () => fresh.sdk.defaultRead(), 'API_DEFAULT_NOT_READY');
  shared.destroy();
  await rejects('deadParent', () => b.sdk.read(shared, 'unexpected-dead'), 'API_INSTANCE_DESTROYED');
  check((await observed()).requests.length === beforeInvalid, 'rejected calls reached wire');
  await read('private-survives-parent', b.sdk.read(b.privateOwner, 'private-survives-parent'));
  const finalDefaults = [parent, b.sdk, fresh.sdk].map(s => s.defaultState());
  check(
    finalDefaults.every(s => s === 'uninitialized'),
    'unexpected default fallback'
  );
  for (const child of [b, fresh]) {
    child.controller.abort();
    child.privateOwner.destroy();
    child.element.remove();
  }
  return { calls, errors, cloneError, messageError, finalDefaults, afterA, final: await observed() };
}
