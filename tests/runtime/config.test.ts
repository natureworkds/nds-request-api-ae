import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRuntimeConfig } from '../../ae/dist/client/index.js';
test('运行时配置只解析明确字段，验证 origin/tag/地址/超时/重试，冻结且不回退', () => {
  for (const invalid of [
    undefined,
    {},
    { origins: [] },
    { origins: [{}] },
    { origins: [{ tag: 'api', baseURL: 'javascript:alert(1)' }] },
    { origins: [{ tag: 'api', baseURL: 'http://user:password@localhost' }] },
    { origins: [{ tag: 'api', baseURL: 'http://localhost', timeout: -1 }] },
    { origins: [{ tag: 'api', baseURL: 'http://localhost', retry: { limit: -1 } }] }
  ]) {
    assert.throws(() => parseRuntimeConfig(invalid));
  }
  const source = {
    origins: [{ tag: 'api', baseURL: 'https://example.com/api', aliases: ['default'] }]
  };
  const parsed = parseRuntimeConfig(source);
  source.origins[0]!.baseURL = 'https://invalid.example';
  assert.equal(parsed.origins[0]!.baseURL, 'https://example.com/api');
  assert.ok(Object.isFrozen(parsed));
  assert.ok(Object.isFrozen(parsed.origins[0]));
});
