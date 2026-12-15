import test from 'node:test';
import assert from 'node:assert/strict';
import { createBusinessResponsePolicy } from '../../ae/dist/client/index.js';
import { createBearerAuthProvider } from '../../ae/dist/client/auth.js';
import { getState } from '../../ae/dist/client/core/state.js';
import { internalOperation } from '../../ae/dist/client/core/operations/operation.js';
import { withRuntime } from '../fixtures/runtime/runtime-v3-harness.mjs';

function operation(path, requirements, statuses = [200]) {
  return {
    origin: 'a',
    method: 'GET',
    path,
    statuses,
    requirements,
    meta: { sourceId: 'fixture', group: 'items', operation: 'list', operationId: 'list', method: 'GET', path }
  };
}
const requirement = (key, scheme, scopes = []) => ({ key, name: key, documentId: 'fixture', scheme, scopes });

test('403 and other HTTP failures bypass policy; secondary decoding cannot hide core status', async () =>
  withRuntime(async ({ create }) => {
    let calls = 0;
    const instance = await create({
      responsePolicies: {
        default: () => {
          calls++;
          throw new Error('policy-secret');
        }
      }
    });
    for (const [route, kind, status] of [
      ['/forbidden', 'auth', 403],
      ['/http-error', 'http', 500],
      ['/malformed-error', 'http', 500]
    ]) {
      await assert.rejects(instance.request(route, { origin: 'a', withResponse: true }), error => {
        assert.equal(error.kind, kind);
        assert.equal(error.response.status, status);
        if (status === 403) assert.equal(error.reason, 'forbidden');
        if (route === '/malformed-error') assert.equal(error.cause.kind, 'parse');
        assert.ok(!JSON.stringify(error).includes('policy-secret'));
        return true;
      });
    }
    assert.equal(calls, 0);
  }));

test('401 can only be refined by valid auth decisions; faulty policies preserve rejected and raw diagnostics', async () =>
  withRuntime(async ({ create }) => {
    const instance = await create();
    for (const [policy, reason] of [
      [() => ({ kind: 'pass' }), 'rejected'],
      [() => ({ kind: 'business' }), 'rejected'],
      [() => ({ kind: 'invalid' }), 'rejected'],
      [() => ({ kind: 'auth', reason: 'expired' }), 'expired'],
      [() => ({ kind: 'auth', reason: 'forbidden' }), 'forbidden'],
      [
        () => {
          throw new Error('policy-secret');
        },
        'rejected'
      ],
      [() => undefined, 'rejected'],
      [
        async () => {
          throw new Error('async-policy-secret');
        },
        'rejected'
      ]
    ])
      await assert.rejects(instance.request('/denied', { origin: 'a', responsePolicy: policy }), error => {
        assert.equal(error.kind, 'auth');
        assert.equal(error.reason, reason);
        assert.equal(error.response.body.code, 'EXPIRED');
        assert.ok(!JSON.stringify(error).includes('secret'));
        return true;
      });
    let unavailable = false;
    await assert.rejects(
      instance.request('/malformed-denied', {
        origin: 'a',
        responsePolicy: context => {
          unavailable = context.decodedAs === 'unavailable';
          throw new Error('policy-secret');
        }
      }),
      error => {
        assert.equal(error.kind, 'auth');
        assert.equal(error.reason, 'rejected');
        assert.equal(error.response.bodyState, 'unavailable');
        assert.deepEqual(
          error.cause.errors.map(cause => cause.kind),
          ['parse', 'config']
        );
        return true;
      }
    );
    assert.equal(unavailable, true);
  }));

test('2xx policy input invalid is parse; illegal sync/async decisions are config, with no unhandled rejection', async () =>
  withRuntime(async ({ create }) => {
    const instance = await create();
    await assert.rejects(
      instance.request('/raw', {
        origin: 'a',
        responsePolicy: createBusinessResponsePolicy({ code: '/missing', success: [0] })
      }),
      error =>
        error.kind === 'parse' && error.errorCode === 'API_RESPONSE_POLICY_INVALID' && error.context.phase === 'parse'
    );
    for (const policy of [
      () => undefined,
      () => ({ kind: 'pass', extra: true }),
      () => ({ kind: 'auth', reason: { toString: () => 'expired' } }),
      () => ({ kind: 'business', code: NaN }),
      () => Promise.reject(new Error('async-secret'))
    ]) {
      // The rejected Promise is created inside and observed by the policy node.
      const checked = instance.request('/raw', { origin: 'a', responsePolicy: policy });
      await assert.rejects(checked, error => error.kind === 'config' && error.context.phase === 'response-policy');
    }
    await new Promise(resolve => setImmediate(resolve));
  }));

test('core parse/status failures run no business policy; cancellation or destroy during policy cannot return success', async () =>
  withRuntime(async ({ create }) => {
    let calls = 0;
    const instance = await create({
      responsePolicies: {
        default: () => {
          calls++;
          return { kind: 'pass' };
        }
      }
    });
    const state = getState(instance);
    await assert.rejects(instance.request('/malformed', { origin: 'a' }), error => error.kind === 'parse');
    await assert.rejects(
      instance.request('/created', { origin: 'a', [internalOperation]: operation('/created', [[]]) }),
      error => error.kind === 'parse'
    );
    assert.equal(calls, 0);
    const controller = new AbortController();
    await assert.rejects(
      instance.request('/raw', {
        origin: 'a',
        signal: controller.signal,
        responsePolicy: () => {
          controller.abort();
          return { kind: 'pass' };
        }
      }),
      error => error.kind === 'abort'
    );
    await assert.rejects(
      instance.request('/raw', {
        origin: 'a',
        responsePolicy: () => {
          instance.destroy();
          return { kind: 'pass' };
        }
      }),
      error => error.kind === 'abort'
    );
    assert.equal(state.outstanding, 0);
  }));

test('invalid asynchronous policy retains real control-work capacity until its underlying settlement', async () =>
  withRuntime(async ({ create }) => {
    const instance = await create({ resources: { sharedWork: { maxOutstanding: 1 } } });
    let finish;
    const value = new Promise(resolve => {
      finish = resolve;
    });
    await assert.rejects(
      instance.request('/raw', { origin: 'a', responsePolicy: () => value }),
      error => error.kind === 'config'
    );
    assert.equal(getState(instance).sharedWork, 1);
    await assert.rejects(
      instance.request('/raw', { origin: 'a', responsePolicy: () => ({ kind: 'pass' }) }),
      error => error.kind === 'abort' && error.errorCode === 'API_SHARED_WORK_LIMIT'
    );
    finish({ kind: 'pass' });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(getState(instance).sharedWork, 0);
    assert.equal((await instance.request('/raw', { origin: 'a' })).code, 500);
  }));

test('Bearer helper resolves only bearer/OAuth/OIDC schemes and never reads its token for Basic/API key', async () =>
  withRuntime(async ({ create, server }) => {
    let reads = 0;
    const provider = createBearerAuthProvider({
      readSnapshot: () => {
        reads++;
        return { token: 'fixture-only' };
      }
    });
    const basic = await create({
      origins: [{ tag: 'a', baseURL: server.baseURL }],
      auth: {
        provider,
        inheritOrigins: ['a'],
        fallback: { type: 'http', scheme: 'basic' }
      }
    });
    await assert.rejects(
      basic.request('/raw', { origin: 'a' }),
      error => error.errorCode === 'AUTH_CREDENTIAL_MISSING'
    );
    assert.equal(reads, 0);
    assert.equal(server.requests.length, 0);
    const schemes = [
      requirement('bearer', { type: 'http', scheme: 'Bearer' }),
      requirement('oauth', { type: 'oauth2' }),
      requirement('oidc', { type: 'openIdConnect', openIdConnectUrl: 'https://invalid.example' }),
      requirement('key', { type: 'apiKey', in: 'query', name: 'api-key' }),
      requirement('basic', { type: 'http', scheme: 'basic' })
    ];
    const resolution = await provider.resolve({ schemes });
    assert.deepEqual(Object.keys(resolution.credentials), ['bearer', 'oauth', 'oidc']);
    assert.equal(reads, 1);
  }));

test('malformed scope proof or Basic credential fields fail before network; valid explicit scope proof passes', async () =>
  withRuntime(async ({ create, server }) => {
    let grantedScopes = 'read:all';
    const provider = createBearerAuthProvider({ readSnapshot: () => ({ token: 'fixture-only', grantedScopes }) });
    const instance = await create({
      origins: [{ tag: 'a', baseURL: server.baseURL }],
      auth: { provider, inheritOrigins: ['a'] }
    });
    const metadata = operation('/raw', [[requirement('oauth', { type: 'oauth2' }, ['read'])]]);
    await assert.rejects(
      instance.request('/raw', { origin: 'a', [internalOperation]: metadata }),
      error => error.errorCode === 'AUTH_SCOPE_INSUFFICIENT'
    );
    assert.equal(server.requests.length, 0);
    grantedScopes = ['read'];
    assert.equal((await instance.request('/raw', { origin: 'a', [internalOperation]: metadata })).authenticated, true);
    const resolved = await provider.resolve({ schemes: metadata.requirements[0] });
    grantedScopes.push('admin');
    assert.deepEqual(resolved.credentials.oauth.grantedScopes, ['read']);
    const basic = await create({
      origins: [{ tag: 'a', baseURL: server.baseURL }],
      auth: {
        inheritOrigins: ['a'],
        fallback: { type: 'http', scheme: 'basic' },
        provider: {
          resolve: context => ({
            credentials: { [context.schemes[0].key]: { kind: 'basic', password: 'fixture-only', charset: 'ascii' } }
          })
        }
      }
    });
    await assert.rejects(
      basic.request('/raw', { origin: 'a' }),
      error => error.errorCode === 'AUTH_CREDENTIAL_MISSING'
    );
    assert.equal(server.requests.length, 1);
  }));
