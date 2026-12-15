import test from 'node:test';
import assert from 'node:assert/strict';
import { withRuntime } from '../fixtures/runtime/runtime-v3-harness.mjs';
import { internal, scheme, bearer, operation, provider } from '../fixtures/runtime/auth-runtime-v3.mjs';
import { getState } from '../../ae/dist/client/core/state.js';
import { createBearerAuthProvider } from '../../ae/dist/client/auth.js';
import { ApiNetworkError } from '../../ae/dist/client/errors.js';
test('invalid auth configuration fails at init and malformed request/provider output never reaches I/O', () =>
  withRuntime(async ({ create, server }) => {
    for (const auth of [
      null,
      { inheritOrigins: 'a' },
      { fallback: { type: 'http', scheme: 'Digest' } },
      { providers: { x: { provider: provider(), allowOrigins: [] } } },
      { provider: { resolve() {}, context: {} }, inheritOrigins: ['a'] },
      { adapters: [null] }
    ])
      await assert.rejects(create({ auth }), error => error.kind === 'config');
    const instance = await create();
    for (const auth of [null, {}, [], { provider: '' }, { requirement: { type: 'wrong' } }, { provider: {} }])
      await assert.rejects(instance.request('/raw', { origin: 'a', auth }), error => error.kind === 'config');
    for (const output of [
      undefined,
      {},
      { credentials: [] },
      { credentials: {}, context: { id: 1, sessionEpoch: 'e', credentialVersion: 0 } }
    ])
      await assert.rejects(
        instance.request('/raw', {
          origin: 'a',
          auth: { provider: { resolve: () => output } },
          [internal]: operation([[bearer]])
        }),
        error => error.errorCode === 'AUTH_PROVIDER_FAILED'
      );
    assert.equal(server.requests.length, 0);
  }));
test('provider name prototype properties and unknown/forbidden origins cannot select credentials', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create({ auth: { providers: { named: { provider: provider(), allowOrigins: ['a'] } } } });
    for (const name of ['toString', '__proto__', 'unknown'])
      await assert.rejects(
        instance.request('/raw', { origin: 'a', auth: { provider: name }, [internal]: operation([[bearer]]) }),
        error => error.errorCode === 'AUTH_PROVIDER_MISSING'
      );
    await assert.rejects(
      create({ origins: [{ tag: 'a', baseURL: server.baseURL, auth: { provider: 'missing' } }] }),
      error => error.errorCode === 'AUTH_PROVIDER_MISSING'
    );
    assert.equal(server.requests.length, 0);
  }));
test('origin provider false closes inheritance but a specific authorized provider can override it', () =>
  withRuntime(async ({ create, server }) => {
    let reads = 0;
    const instance = await create({
      origins: [{ tag: 'a', baseURL: server.baseURL, auth: { provider: false } }],
      auth: {
        provider: {
          resolve() {
            reads++;
            return null;
          }
        },
        inheritOrigins: ['a'],
        providers: { specific: { provider: provider(), allowOrigins: ['a'] } }
      }
    });
    await assert.rejects(
      instance.request('/raw', { origin: 'a', [internal]: operation([[bearer]]) }),
      error => error.errorCode === 'AUTH_PROVIDER_MISSING'
    );
    await instance.request('/raw', { origin: 'a', auth: { provider: 'specific' }, [internal]: operation([[bearer]]) });
    assert.equal(reads, 0);
    assert.equal(server.requests.length, 1);
  }));
test('illegal async supports retains actual work capacity and a late resolution does not send', () =>
  withRuntime(async ({ create, server }) => {
    let finish;
    const pending = new Promise(resolve => {
      finish = resolve;
    });
    const instance = await create({
      resources: { sharedWork: { maxOutstanding: 1 } },
      auth: {
        provider: provider('custom'),
        inheritOrigins: ['a'],
        adapters: [{ id: 'custom', supports: () => pending, encode: () => ({ headers: { 'X-Fixture': 'value' } }) }]
      }
    });
    const options = { origin: 'a', [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' })]]) };
    await assert.rejects(instance.request('/raw', options), error => error.kind === 'config');
    assert.equal(getState(instance).sharedWork, 1);
    await assert.rejects(instance.request('/raw', options), error => error.errorCode === 'API_SHARED_WORK_LIMIT');
    finish(true);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(getState(instance).sharedWork, 0);
    assert.equal(server.requests.length, 0);
  }));
test('cancelled adapter retains real work until settlement and cannot publish a late request', () =>
  withRuntime(async ({ create, server }) => {
    let finish, entered;
    const ready = new Promise(resolve => {
      entered = resolve;
    });
    const instance = await create({
      auth: {
        provider: provider('custom'),
        inheritOrigins: ['a'],
        adapters: [
          {
            id: 'custom',
            supports: () => true,
            encode: () => {
              entered();
              return new Promise(resolve => {
                finish = resolve;
              });
            }
          }
        ]
      }
    });
    const controller = new AbortController();
    const call = instance.request('/raw', {
      origin: 'a',
      signal: controller.signal,
      [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' })]])
    });
    const rejected = assert.rejects(call, error => error.kind === 'abort');
    await ready;
    controller.abort();
    await rejected;
    assert.equal(getState(instance).sharedWork, 1);
    finish({ headers: { 'X-Fixture': 'late' } });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(getState(instance).sharedWork, 0);
    assert.equal(server.requests.length, 0);
  }));
test('Bearer helper is lazy and exposes context only with an actual subscription source', () => {
  let reads = 0,
    notify;
  let current = { token: 'synthetic', context: { id: 'user', sessionEpoch: 'e1', credentialVersion: 0 } };
  const readSnapshot = () => {
    reads++;
    return current;
  };
  assert.equal(createBearerAuthProvider({ readSnapshot }).context, undefined);
  assert.equal(reads, 0);
  const helper = createBearerAuthProvider({
    readSnapshot,
    subscribe: listener => {
      notify = listener;
      return () => {
        notify = undefined;
      };
    }
  });
  assert.equal(reads, 0);
  const changes = [],
    stop = helper.context.subscribe(id => changes.push(id));
  current = { token: 'new', context: { id: 'user', sessionEpoch: 'e2', credentialVersion: 0 } };
  notify();
  current = null;
  notify();
  assert.deepEqual(changes, ['user', 'user']);
  stop();
  assert.equal(notify, undefined);
});
test('resolver and adapter exceptions keep their hook category and never leak material through JSON diagnostics', () =>
  withRuntime(async ({ create, server }) => {
    const cause = new ApiNetworkError('synthetic-sensitive-value', {
      errorCode: 'API_NETWORK_FAILED',
      context: { phase: 'auth' }
    });
    const faulty = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve() {
            throw cause;
          }
        }
      }
    });
    await assert.rejects(
      faulty.request('/raw', { origin: 'a', [internal]: operation([[bearer]]) }),
      error => error.errorCode === 'AUTH_PROVIDER_FAILED' && !JSON.stringify(error).includes('sensitive')
    );
    const adapted = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: provider('custom'),
        adapters: [
          {
            id: 'custom',
            supports: () => true,
            encode() {
              throw cause;
            }
          }
        ]
      }
    });
    await assert.rejects(
      adapted.request('/raw', {
        origin: 'a',
        [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' })]])
      }),
      error => error.kind === 'config' && !JSON.stringify(error).includes('sensitive')
    );
    assert.equal(server.requests.length, 0);
  }));
test('provider metadata and credentials are snapshotted before an asynchronous AND adapter', () =>
  withRuntime(async ({ create, server }) => {
    let entered, finish;
    const ready = new Promise(resolve => {
      entered = resolve;
    });
    const credentials = {
      custom: { kind: 'custom', adapterId: 'custom', value: 'synthetic' },
      bearer: { kind: 'bearer', token: 'original' }
    };
    const instance = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve(ctx) {
            assert.ok(Object.isFrozen(ctx) && Object.isFrozen(ctx.requirements[0]) && Object.isFrozen(ctx.schemes[0]));
            return { credentials };
          }
        },
        adapters: [
          {
            id: 'custom',
            supports: () => true,
            encode: () => {
              entered();
              return new Promise(resolve => {
                finish = resolve;
              });
            }
          }
        ]
      }
    });
    const call = instance.request('/raw', {
      origin: 'a',
      [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' }), bearer]])
    });
    await ready;
    credentials.bearer.token = 'changed';
    finish({ headers: { 'X-Adapter': 'ready' } });
    await call;
    assert.equal(server.requests[0].authorization, 'Bearer original');
  }));
test('undefined optional override fields inherit while empty effective overrides and malformed Bearer bytes are rejected', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create({ auth: { providers: { named: { provider: provider(), allowOrigins: ['a'] } } } });
    await instance.request('/raw', {
      origin: 'a',
      auth: { provider: undefined, requirement: { type: 'http', scheme: 'bearer' } },
      [internal]: operation([[bearer]], { provider: 'named' })
    });
    await assert.rejects(
      instance.request('/raw', { origin: 'a', auth: { provider: undefined } }),
      error => error.kind === 'config'
    );
    for (const token of [' ', 'has space', 'control\nvalue'])
      await assert.rejects(
        instance.request('/raw', {
          origin: 'a',
          auth: { provider: provider('bearer', token) },
          [internal]: operation([[bearer]])
        }),
        error => error.errorCode === 'AUTH_CREDENTIAL_MISSING'
      );
    assert.equal(server.requests.length, 1);
  }));
test('browser-forbidden headers are rejected consistently for manual and adapter injection', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create();
    for (const [name, value] of [
      ['Origin', 'https://invalid.example'],
      ['Referer', 'https://invalid.example'],
      ['Accept-Encoding', 'gzip'],
      ['Cookie2', 'value'],
      ['X-HTTP-Method-Override', 'GET, TRACE']
    ])
      await assert.rejects(
        instance.request('/raw', { origin: 'a', headers: { [name]: value }, auth: 'none' }),
        error => error.kind === 'config'
      );
    const adapter = await create({
      auth: {
        provider: provider('custom'),
        inheritOrigins: ['a'],
        adapters: [
          { id: 'custom', supports: () => true, encode: () => ({ headers: { Origin: 'https://invalid.example' } }) }
        ]
      }
    });
    await assert.rejects(
      adapter.request('/raw', {
        origin: 'a',
        [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' })]])
      }),
      error => error.kind === 'config'
    );
    assert.equal(server.requests.length, 0);
    await instance.request('/raw', {
      origin: 'a',
      auth: 'none',
      headers: { 'X-HTTP-Method-Override': '"GET,TRACE,POST"' }
    });
    assert.equal(server.requests.length, 1);
  }));
