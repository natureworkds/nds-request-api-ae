import test from 'node:test';
import assert from 'node:assert/strict';
import { withRuntime } from '../fixtures/runtime/runtime-v3-harness.mjs';
import { internal, scheme, bearer, basic, operation, provider } from '../fixtures/runtime/auth-runtime-v3.mjs';
test('request provider alone cannot erase an operation anonymous requirement or cause credential lookup', () =>
  withRuntime(async ({ create, server }) => {
    let reads = 0;
    const instance = await create();
    const result = await instance.request('/raw', {
      origin: 'a',
      auth: {
        provider: {
          resolve() {
            reads++;
            return null;
          }
        }
      },
      [internal]: operation([[bearer]], 'none')
    });
    assert.equal(result.authenticated, false);
    assert.equal(reads, 0);
    assert.equal(server.requests.length, 1);
  }));
test('request requirement alone retains an operation named provider before origin/global defaults', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create({
      auth: { providers: { operation: { allowOrigins: ['a'], provider: provider('bearer', 'operation-token') } } }
    });
    await instance.request('/raw', {
      origin: 'a',
      auth: { requirement: { type: 'http', scheme: 'bearer' } },
      [internal]: operation([[bearer]], { provider: 'operation' })
    });
    assert.equal(server.requests[0].authorization, 'Bearer operation-token');
  }));
test('explicit custom adapter can encode a non-Bearer credential for a built-in recognized scheme', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create({
      auth: {
        provider: provider('custom'),
        inheritOrigins: ['a'],
        adapters: [
          { id: 'custom', supports: () => true, encode: () => ({ headers: { Authorization: 'Custom fixture' } }) }
        ]
      }
    });
    await instance.request('/raw', { origin: 'a', [internal]: operation([[bearer]]) });
    assert.equal(server.requests[0].authorization, 'Custom fixture');
  }));
test('one manual Authorization header cannot satisfy conflicting Bearer AND Basic schemes', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create();
    await assert.rejects(
      instance.request('/raw', {
        origin: 'a',
        headers: { Authorization: 'Bearer fixture' },
        [internal]: operation([[bearer, basic]])
      }),
      error => error.kind === 'auth'
    );
    assert.equal(server.requests.length, 0);
  }));
test('adapter malformed query/header/credentials data is config failure before I/O', () =>
  withRuntime(async ({ create, server }) => {
    for (const output of [
      {},
      { query: 'wrong' },
      { query: [['key', 1]] },
      { headers: { cookie: 'forbidden' } },
      { credentials: 'wrong' },
      {
        headers: [
          ['X-Key', 'a'],
          ['x-key', 'b']
        ]
      }
    ]) {
      const instance = await create({
        origins: [{ tag: 'a', baseURL: server.baseURL, auth: { allowQueryApiKey: true } }],
        auth: {
          provider: provider('custom'),
          inheritOrigins: ['a'],
          adapters: [{ id: 'custom', supports: () => true, encode: () => output }]
        }
      });
      await assert.rejects(
        instance.request('/raw', {
          origin: 'a',
          [internal]: operation([[scheme('custom', { type: 'http', scheme: 'fixture' })]])
        }),
        error => error.kind === 'config'
      );
    }
    assert.equal(server.requests.length, 0);
  }));
test('mutualTLS cannot be claimed satisfied by a JavaScript adapter/header', () =>
  withRuntime(async ({ create, server }) => {
    let calls = 0;
    const instance = await create({
      auth: {
        provider: provider('custom'),
        inheritOrigins: ['a'],
        adapters: [
          {
            id: 'custom',
            supports: () => true,
            encode: () => {
              calls++;
              return {};
            }
          }
        ]
      }
    });
    await assert.rejects(
      instance.request('/raw', { origin: 'a', [internal]: operation([[scheme('mtls', { type: 'mutualTLS' })]]) }),
      error => error.errorCode === 'AUTH_SCHEME_UNSUPPORTED'
    );
    assert.equal(calls, 0);
    assert.equal(server.requests.length, 0);
  }));
test('null request auth is a configuration error, never a network failure', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create();
    await assert.rejects(instance.request('/raw', { origin: 'a', auth: null }), error => error.kind === 'config');
    assert.equal(server.requests.length, 0);
  }));
