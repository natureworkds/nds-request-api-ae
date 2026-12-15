import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NdsAPI, createHttp } from '../../ae/dist/client/index.js';
test('销毁过程中才完成的 scheme factory 必须清理一次，不能重新激活实例', async () => {
  let resolve!: (value: { dispose: () => void }) => void;
  let created!: () => void;
  const started = new Promise<void>(done => {
    created = done;
  });
  let disposed = 0;
  const api = new NdsAPI({
    origins: [
      {
        tag: 'api',
        name: 'default',
        aliases: ['alias'],
        baseURL: 'http://127.0.0.1:1',
        scheme: 'slow'
      }
    ],
    customSchemes: {
      slow: () => {
        created();
        return new Promise(done => {
          resolve = done;
        });
      }
    }
  });
  const rejected = assert.rejects(createHttp(api).get('/test'), { name: 'AbortError' });
  await started;
  api.destroy();
  api.destroy();
  await rejected;
  resolve({
    dispose: () => {
      disposed++;
    }
  });
  await new Promise(done => setTimeout(done, 0));
  assert.equal(disposed, 1);
  assert.equal(api.getActiveCount(), 0);
});
test('onError 长时间未完成时，destroy 仍能终止请求并清空计数', async () => {
  let called!: () => void;
  const started = new Promise<void>(done => {
    called = done;
  });
  const api = new NdsAPI({
    origins: [{ tag: 'api', baseURL: 'http://127.0.0.1:1', retry: { limit: 0 } }],
    onError: () => {
      called();
      return new Promise(() => {});
    }
  });
  const request = createHttp(api).get('/unreachable');
  const rejected = assert.rejects(request, { name: 'AbortError' });
  await started;
  api.destroy();
  await rejected;
  assert.equal(api.getActiveCount(), 0);
});
