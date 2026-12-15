import test from 'node:test';
import assert from 'node:assert/strict';
import { createOperationContext } from '../../ae/dist/client/index.js';
import { withHelpers, session } from '../fixtures/runtime/helpers-runtime-v3.mjs';

test('manual Authorization cannot masquerade as an anonymous recoverable operation', () =>
  withHelpers(async f => {
    const { instance, call } = await f.create();
    const ctx = createOperationContext(instance, {
      operation: { origin: 'backend', method: 'POST', path: '/write' },
      input: { json: { name: 'fixture' } },
      subject: 'fixture-user',
      target: 'fixture-realm'
    });
    await assert.rejects(
      call('/write', {
        method: 'POST',
        ...ctx.input,
        ...ctx.requestOptions,
        headers: { Authorization: 'Bearer synthetic-fixture' }
      }),
      error => error.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID'
    );
    assert.equal(f.requests.length, 0);
    assert.equal(ctx.state, 'ready');
  }));

test('identical snapshot labels from another provider do not change the bound credential source', () =>
  withHelpers(async f => {
    const one = session(),
      two = session();
    const { instance, call } = await f.create({
      origins: [{ tag: 'backend', baseURL: f.baseURL }],
      auth: { provider: one.provider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }
    });
    const ctx = createOperationContext(instance, {
      operation: { origin: 'backend', method: 'POST', path: '/lost' },
      input: { json: { name: 'fixture' } },
      subject: 'fixture-user',
      target: 'fixture-realm'
    });
    const options = { method: 'POST', ...ctx.input, ...ctx.requestOptions };
    await assert.rejects(call('/lost', options), error => error.kind === 'network');
    await assert.rejects(
      call('/lost', {
        ...options,
        auth: { provider: two.provider }
      }),
      error => error.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID'
    );
    assert.equal(ctx.state, 'unknown');
    assert.equal(f.requests.length, 1);
  }));
