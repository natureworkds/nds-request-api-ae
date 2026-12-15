import test from 'node:test';
import assert from 'node:assert/strict';
import { createNdsAPI, createHttp, initNdsRequest, destroyNdsRequest } from '../../ae/dist/client/index.js';
import { createSseClient } from '../../ae/dist/client/sse.js';
import { createWsClient } from '../../ae/dist/client/ws.js';
import { createBootOwner } from '../../ae/dist/client/quasar-owner.js';
const config = () => ({ origins: [{ tag: 'a', baseURL: 'http://127.0.0.1:9988' }] });
function replace(object, key, value) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  Object.defineProperty(object, key, { configurable: true, writable: true, value });
  return () => {
    if (descriptor) Object.defineProperty(object, key, descriptor);
    else delete object[key];
  };
}
function client() {
  return replace(globalThis, 'window', { location: new URL('http://127.0.0.1:9988') });
}
const missing =
  (key, transport = 'http') =>
  e =>
    e.kind === 'config' &&
    e.errorCode === 'API_CAPABILITY_MISSING' &&
    e.context.transport === transport &&
    e.message.includes(key);
for (const name of [
  'fetch',
  'Request',
  'Response',
  'Headers',
  'URL',
  'URLSearchParams',
  'AbortController',
  'AbortSignal',
  'TextEncoder',
  'structuredClone',
  'Blob',
  'FormData'
])
  test('init and boot reject missing ' + name + ' before host configure or credentials', async () => {
    const restoreWindow = client();
    let configured = 0,
      read = 0;
    const cfg = config();
    Object.defineProperty(cfg, 'auth', {
      get() {
        read++;
        return undefined;
      }
    });
    const undo = replace(globalThis, name, undefined);
    try {
      await assert.rejects(createNdsAPI(cfg), missing(name));
      await assert.rejects(initNdsRequest(cfg), missing(name));
      const owner = createBootOwner();
      await assert.rejects(
        owner.run(
          {
            configure() {
              configured++;
              return cfg;
            }
          },
          { app: {}, router: {} }
        ),
        missing(name)
      );
      owner.dispose();
      assert.equal(read, 0);
      assert.equal(configured, 0);
    } finally {
      undo();
      destroyNdsRequest();
      restoreWindow();
    }
  });
test('missing secure-context randomUUID is a named capability failure', async () => {
  const restore = client(),
    undo = replace(globalThis.crypto, 'randomUUID', undefined);
  try {
    await assert.rejects(createNdsAPI(config()), missing('crypto.randomUUID'));
  } finally {
    undo();
    restore();
  }
});
for (const key of ['ReadableStream', 'TextDecoder', 'WebSocket'])
  test('unused stream capability ' + key + ' does not reject HTTP, only requested protocol', async () => {
    const restore = client(),
      undo = replace(globalThis, key, undefined);
    let instance;
    try {
      instance = await createNdsAPI(config());
      assert.equal(instance.state, 'ready');
      if (key === 'WebSocket')
        assert.throws(
          () =>
            createWsClient(instance, {
              origin: 'a',
              path: '/ws',
              ticket: { origin: 'a', path: '/ticket', audience: 'fixture' }
            }),
          missing(key, 'websocket')
        );
      else assert.throws(() => createSseClient(instance, { origin: 'a', path: '/events' }), missing(key, 'sse'));
    } finally {
      instance?.destroy();
      undo();
      restore();
    }
  });
test('a capability removed after initialization still fails before request credentials and network', async () => {
  const restore = client();
  let reads = 0,
    io = 0;
  const undoFetch = replace(globalThis, 'fetch', () => {
    io++;
    throw new Error('must not send');
  });
  const instance = await createNdsAPI({
    ...config(),
    auth: {
      inheritOrigins: ['a'],
      provider: {
        resolve() {
          reads++;
          return null;
        }
      }
    }
  });
  const http = createHttp(instance),
    undo = replace(globalThis, 'Headers', undefined);
  try {
    await assert.rejects(http.get('/echo', { origin: 'a' }), missing('Headers'));
    assert.equal(reads, 0);
    assert.equal(io, 0);
  } finally {
    undo();
    instance.destroy();
    undoFetch();
    restore();
  }
});
