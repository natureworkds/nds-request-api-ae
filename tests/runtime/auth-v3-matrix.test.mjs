import test from 'node:test';
import assert from 'node:assert/strict';
import { withRuntime } from '../fixtures/runtime/runtime-v3-harness.mjs';
import { internal, scheme, bearer, operation } from '../fixtures/runtime/auth-runtime-v3.mjs';
const key = scheme('key', { type: 'apiKey', in: 'header', name: 'X-Fixture-Key' });
const query = scheme('query', { type: 'apiKey', in: 'query', name: 'unusual-credential' });
for (const [name, requirement, credential, expected] of [
  ['bearer', bearer, { kind: 'bearer', token: 'synthetic-token' }, ['authorization', 'Bearer synthetic-token']],
  ['header key', key, { kind: 'api-key', value: 'synthetic-key' }, ['x-fixture-key', 'synthetic-key']],
  ['query key', query, { kind: 'api-key', value: 'synthetic-query' }, ['query', 'synthetic-query']],
  [
    'Basic ascii',
    scheme('basic', { type: 'http', scheme: 'basic' }),
    { kind: 'basic', username: 'user', password: 'pass', charset: 'ascii' },
    ['authorization', 'Basic dXNlcjpwYXNz']
  ],
  [
    'Basic UTF8',
    scheme('basic', { type: 'http', scheme: 'basic' }),
    { kind: 'basic', username: 'us\u00e9r', password: 'p\u00e4ss', charset: 'utf-8' },
    ['authorization', 'Basic ' + Buffer.from('us\u00e9r:p\u00e4ss').toString('base64')]
  ],
  [
    'OAuth scopes',
    scheme('oauth', { type: 'oauth2' }, ['read']),
    { kind: 'bearer', token: 'synthetic-oauth', grantedScopes: ['read'] },
    ['authorization', 'Bearer synthetic-oauth']
  ],
  [
    'OIDC access token',
    scheme('oidc', { type: 'openIdConnect', openIdConnectUrl: 'https://never-discover.invalid' }, ['read']),
    { kind: 'bearer', token: 'synthetic-access', grantedScopes: ['read'] },
    ['authorization', 'Bearer synthetic-access']
  ]
])
  test(`scheme matrix: ${name} actual request`, () =>
    withRuntime(async ({ create, server }) => {
      let reads = 0;
      const instance = await create({
        origins: [{ tag: 'a', baseURL: server.baseURL, auth: { allowQueryApiKey: true } }],
        auth: {
          provider: {
            resolve: context => {
              reads++;
              assert.equal(context.originTag, 'a');
              assert.equal(context.sourceId, 'fixture');
              return { credentials: { [requirement.key]: credential } };
            }
          },
          inheritOrigins: ['a']
        }
      });
      await instance.request('/raw', { origin: 'a', [internal]: operation([[requirement]]) });
      assert.equal(reads, 1);
      assert.equal(server.requests.length, 1);
      if (expected[0] === 'query')
        assert.equal(
          new URL(server.requests[0].path, server.baseURL).searchParams.get('unusual-credential'),
          expected[1]
        );
      else assert.equal(server.requests[0].headers[expected[0]], expected[1]);
    }));
test('AND is complete and conflicting OR branch injection never contaminates the selected branch', () =>
  withRuntime(async ({ create, server }) => {
    const other = scheme('other', { type: 'http', scheme: 'bearer' });
    let reads = 0;
    const instance = await create({
      origins: [{ tag: 'a', baseURL: server.baseURL, auth: { allowQueryApiKey: true } }],
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve: () => {
            reads++;
            return {
              credentials: {
                bearer: { kind: 'bearer', token: 'first' },
                other: { kind: 'bearer', token: 'conflict' },
                key: { kind: 'api-key', value: 'selected' },
                query: { kind: 'api-key', value: 'query' }
              }
            };
          }
        }
      }
    });
    await instance.request('/raw', { origin: 'a', [internal]: operation([[bearer, other, query], [key]]) });
    assert.equal(server.requests[0].authorization, undefined);
    assert.equal(server.requests[0].path, '/raw');
    assert.equal(server.requests[0].headers['x-fixture-key'], 'selected');
    await instance.request('/raw', { origin: 'a', [internal]: operation([[key, query]]) });
    assert.equal(new URL(server.requests[1].path, server.baseURL).searchParams.get('unusual-credential'), 'query');
    assert.equal(reads, 2);
  }));
test('OR declaration order includes explicit anonymous branches without invented fallback or unnecessary token reads', () =>
  withRuntime(async ({ create, server }) => {
    let reads = 0,
      available = true;
    const instance = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve: () => {
            reads++;
            return available ? { credentials: { bearer: { kind: 'bearer', token: 'ordered' } } } : null;
          }
        }
      }
    });
    await instance.request('/raw', { origin: 'a', [internal]: operation([[], [bearer]]) });
    assert.equal(reads, 0);
    await instance.request('/raw', { origin: 'a', [internal]: operation([[bearer], []]) });
    assert.equal(reads, 1);
    assert.equal(server.requests[1].authorization, 'Bearer ordered');
    available = false;
    await instance.request('/raw', { origin: 'a', [internal]: operation([[bearer], []]) });
    assert.equal(server.requests[2].authorization, undefined);
    await assert.rejects(
      instance.request('/raw', { origin: 'a', [internal]: operation([[bearer]]) }),
      error => error.errorCode === 'AUTH_CREDENTIAL_MISSING' && error.context.schemeKeys[0] === 'bearer'
    );
    assert.equal(server.requests.length, 3);
  }));
test('cookie credentials forwarding respects request/origin override without inventing a browser cookie jar', () =>
  withRuntime(async ({ create, server }) => {
    const mode = [],
      fetch = globalThis.fetch;
    globalThis.fetch = request => {
      mode.push(request.credentials);
      return fetch(request);
    };
    try {
      const cookie = scheme('cookie', { type: 'apiKey', in: 'cookie', name: 'session' });
      const instance = await create({
        auth: {
          inheritOrigins: ['a'],
          provider: { resolve: () => ({ credentials: { cookie: { kind: 'browser-cookie', credentials: 'include' } } }) }
        }
      });
      await instance.request('/raw', { origin: 'a', [internal]: operation([[cookie]]) });
      await instance.request('/raw', { origin: 'a', credentials: 'omit', [internal]: operation([[cookie]]) });
      assert.deepEqual(mode, ['include', 'omit']);
      assert.ok(server.requests.every(item => item.headers.cookie === undefined));
    } finally {
      globalThis.fetch = fetch;
    }
  }));
test('manual scope proof is never inferred from a Bearer string and raw cookie strings are not accepted', () =>
  withRuntime(async ({ create, server }) => {
    const instance = await create();
    await assert.rejects(
      instance.request('/raw', {
        origin: 'a',
        headers: { Authorization: 'Bearer opaque' },
        [internal]: operation([[scheme('oauth', { type: 'oauth2' }, ['read'])]])
      }),
      error => error.errorCode === 'AUTH_SCOPE_INSUFFICIENT'
    );
    await assert.rejects(
      instance.request('/raw', { origin: 'a', headers: { Cookie: 'not-allowed' }, auth: 'none' }),
      error => error.kind === 'config'
    );
    assert.equal(server.requests.length, 0);
  }));
test('an HTTP 401 does not negotiate another OR branch or call the resolver again', () =>
  withRuntime(async ({ create, server }) => {
    let reads = 0;
    const instance = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve() {
            reads++;
            return {
              credentials: { bearer: { kind: 'bearer', token: 'first' }, key: { kind: 'api-key', value: 'second' } }
            };
          }
        }
      }
    });
    await assert.rejects(
      instance.request('/denied', { origin: 'a', [internal]: { ...operation([[bearer], [key]]), path: '/denied' } }),
      error => error.kind === 'auth' && error.response.status === 401
    );
    assert.equal(reads, 1);
    assert.equal(server.requests.length, 1);
    assert.equal(server.requests[0].authorization, 'Bearer first');
  }));
test('OR scopes retain separate alternatives for the same credential key', () =>
  withRuntime(async ({ create, server }) => {
    const oauth = scope => scheme('oauth', { type: 'oauth2' }, [scope]);
    const instance = await create({
      auth: {
        inheritOrigins: ['a'],
        provider: {
          resolve(ctx) {
            assert.deepEqual(
              ctx.schemes.map(s => s.scopes),
              [['admin'], ['read']]
            );
            return { credentials: { oauth: { kind: 'bearer', token: 'scoped', grantedScopes: ['read'] } } };
          }
        }
      }
    });
    await instance.request('/raw', { origin: 'a', [internal]: operation([[oauth('admin')], [oauth('read')]]) });
    assert.equal(server.requests.length, 1);
  }));
