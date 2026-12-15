import test from 'node:test';
import assert from 'node:assert/strict';
import { defineNdsRequestConfig } from '../../ae/dist/client/quasar.js';
import { createBootOwner } from '../../ae/dist/client/quasar-owner.js';
import { initNdsRequest, destroyNdsRequest, getNdsRequest, getNdsRequestState } from '../../ae/dist/client/index.js';
import { withRuntime } from '../fixtures/runtime/runtime-v3-harness.mjs';
import { deferred } from '../fixtures/runtime/recovery-runtime-v3.mjs';
const app = () => {
  const handlers = [];
  return {
    handlers,
    onUnmount: f => handlers.push(f),
    unmount() {
      handlers.forEach(f => f());
    }
  };
};
const context = target => ({ app: target ?? app(), router: {}, publicPath: '/', urlPath: '/', redirect() {} });
const config = baseURL => ({ origins: [{ tag: 'a', baseURL, auth: 'none' }] });
async function runtime(run) {
  destroyNdsRequest();
  try {
    await withRuntime(run);
  } finally {
    destroyNdsRequest();
  }
}
test('config identity helper neither executes configure nor creates runtime; invalid modes reject', () => {
  let calls = 0;
  const setup = {
    configure() {
      calls++;
      return config('/api');
    }
  };
  assert.equal(defineNdsRequestConfig(setup), setup);
  assert.equal(calls, 0);
  for (const bad of [
    null,
    {},
    { mode: 'other', configure() {} },
    { mode: 'manual', configure: undefined },
    { mode: 'manual', extra: 1 }
  ])
    assert.throws(
      () => defineNdsRequestConfig(bad),
      e => e.kind === 'config'
    );
});
test('automatic boot awaits configure, shares own run and unmount releases only owned instance', () =>
  runtime(async ({ server, create }) => {
    const gate = deferred(),
      owner = createBootOwner(),
      ctx = context();
    let seen,
      called = 0;
    const setup = {
      async configure(input) {
        seen = input;
        called++;
        await gate.promise;
        return config(server.baseURL);
      }
    };
    const one = owner.run(setup, ctx),
      two = owner.run(setup, ctx);
    assert.equal(one, two);
    assert.equal(called, 1);
    assert.equal(seen.app, ctx.app);
    assert.ok(seen.signal instanceof AbortSignal);
    assert.throws(getNdsRequest, e => e.errorCode === 'API_DEFAULT_NOT_READY');
    gate.resolve();
    await one;
    const owned = getNdsRequest(),
      independent = await create();
    await owned.request('/raw', { origin: 'a' });
    ctx.app.unmount();
    assert.equal(owned.state, 'destroyed');
    assert.equal(independent.state, 'ready');
    owner.dispose();
  }));
test('manual boot borrows no default ownership and does not destroy another app', () =>
  runtime(async ({ server }) => {
    const other = await initNdsRequest(config(server.baseURL)),
      owner = createBootOwner(),
      ctx = context();
    await owner.run({ mode: 'manual' }, ctx);
    ctx.app.unmount();
    owner.dispose();
    assert.equal(getNdsRequest(), other);
    assert.equal(other.state, 'ready');
  }));
test('automatic boot rejects an existing manual default without invoking configure', () =>
  runtime(async ({ server }) => {
    const existing = await initNdsRequest(config(server.baseURL)),
      owner = createBootOwner();
    let calls = 0;
    await assert.rejects(
      owner.run(
        {
          configure() {
            calls++;
            return config(server.baseURL);
          }
        },
        context()
      ),
      e => e.errorCode === 'API_ALREADY_INITIALIZED'
    );
    owner.dispose();
    assert.equal(calls, 0);
    assert.equal(getNdsRequest(), existing);
  }));
test('dispose during async configure ends waiting and ignores late completion', () =>
  runtime(async ({ server }) => {
    const gate = deferred(),
      owner = createBootOwner();
    let signal;
    const promise = owner.run(
      {
        async configure(ctx) {
          signal = ctx.signal;
          await gate.promise;
          return config(server.baseURL);
        }
      },
      context()
    );
    owner.dispose();
    await assert.rejects(promise, e => e.kind === 'abort');
    assert.equal(signal.aborted, true);
    gate.resolve();
    await new Promise(r => setImmediate(r));
    assert.throws(getNdsRequest, e => e.errorCode === 'API_DEFAULT_NOT_READY');
  }));
test('late old dispose cannot destroy a newer default; repeated HMR uses one unmount registration', () =>
  runtime(async ({ server }) => {
    const ctx = context(),
      one = createBootOwner();
    await one.run({ configure: () => config(server.baseURL) }, ctx);
    const first = getNdsRequest();
    one.dispose();
    const two = createBootOwner();
    await two.run({ configure: () => config(server.baseURL) }, ctx);
    const second = getNdsRequest();
    one.dispose();
    assert.equal(getNdsRequest(), second);
    assert.equal(first.state, 'destroyed');
    assert.equal(ctx.app.handlers.length, 1);
    ctx.app.unmount();
    assert.equal(second.state, 'destroyed');
  }));
test('a concurrent app cannot take the pending app ownership reservation', () =>
  runtime(async ({ server }) => {
    const gate = deferred(),
      ctx = context(),
      one = createBootOwner(),
      two = createBootOwner();
    const pending = one.run(
      {
        async configure() {
          await gate.promise;
          return config(server.baseURL);
        }
      },
      ctx
    );
    await assert.rejects(
      two.run({ configure: () => config(server.baseURL) }, ctx),
      e => e.errorCode === 'API_ALREADY_INITIALIZED'
    );
    gate.resolve();
    await pending;
    ctx.app.unmount();
    assert.throws(getNdsRequest, e => e.errorCode === 'API_DEFAULT_NOT_READY');
  }));
test('manual takeover while configure waits survives old owner failure and disposal', () =>
  runtime(async ({ server }) => {
    const gate = deferred(),
      owner = createBootOwner(),
      pending = owner.run(
        {
          async configure() {
            await gate.promise;
            return config(server.baseURL);
          }
        },
        context()
      );
    const manual = await initNdsRequest(config(server.baseURL));
    gate.resolve();
    await assert.rejects(pending, e => e.errorCode === 'API_ALREADY_INITIALIZED');
    owner.dispose();
    assert.equal(getNdsRequest(), manual);
  }));
test('creator cancellation and supersession cannot leave initialization stuck or resurrect old default', () =>
  runtime(async ({ server }) => {
    const controller = new AbortController(),
      cfg = config(server.baseURL);
    const first = initNdsRequest(cfg, { signal: controller.signal });
    controller.abort();
    await assert.rejects(first);
    assert.equal(getNdsRequestState(), 'failed');
    const second = await initNdsRequest(cfg);
    assert.equal(getNdsRequest(), second);
    destroyNdsRequest();
    const old = initNdsRequest(cfg);
    destroyNdsRequest();
    const next = initNdsRequest(config(server.baseURL));
    await assert.rejects(old);
    assert.equal(getNdsRequest(), await next);
  }));
test('borrower initialization cancellation does not abort creating owner', () =>
  runtime(async ({ server }) => {
    const cfg = config(server.baseURL),
      controller = new AbortController(),
      owner = initNdsRequest(cfg),
      borrow = initNdsRequest(cfg, { signal: controller.signal });
    controller.abort();
    await assert.rejects(borrow, e => e.kind === 'abort');
    assert.equal(getNdsRequest(), await owner);
  }));
test('server-side boot rejects before executing host configure', async () => {
  const before = globalThis.window;
  delete globalThis.window;
  let calls = 0;
  try {
    await assert.rejects(
      createBootOwner().run(
        {
          configure() {
            calls++;
            return config('/api');
          }
        },
        context()
      ),
      e => e.errorCode === 'API_PLATFORM_UNSUPPORTED'
    );
    assert.equal(calls, 0);
  } finally {
    if (before !== undefined) globalThis.window = before;
  }
});
