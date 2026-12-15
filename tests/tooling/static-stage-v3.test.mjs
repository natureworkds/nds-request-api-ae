import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { staticRequestContext } from '../../scripts/verification/browser/fixture-static-v3.mjs';
import { prepareStableAssets } from '../../scripts/verification/browser/rl30-stable-assets-v3.mjs';

test('请求来源只保留同源白名单路径与验收标记，不保存凭据或任意查询', () => {
  const req = {
    headers: {
      host: '127.0.0.1:9560',
      referer: 'http://127.0.0.1:9560/?nds-acceptance=prior-naive&token=secret',
      'sec-fetch-dest': 'script',
      cookie: 'secret'
    }
  };
  const row = staticRequestContext(req, '/assets/naive.js', 'antd', 7);
  assert.deepEqual(row.referer, { path: '/', navigationTag: 'prior-naive' });
  assert.equal(row.stage, 'antd');
  assert.equal(row.sequence, 7);
  assert.equal(row.destination, 'script');
  assert.ok(!JSON.stringify(row).includes('secret'));
  req.headers.priority = 'u=1, i';
  req.headers.purpose = 'prefetch';
  assert.deepEqual(staticRequestContext(req, '/', 'test', 8).hints, { purpose: 'prefetch', priority: 'u=1, i' });
  req.headers.priority = 'Bearer secret';
  assert.equal(staticRequestContext(req, '/', 'test', 9).hints.priority, '<unrecognized>');
  req.headers.referer = 'https://elsewhere.test/?secret=1';
  assert.equal(staticRequestContext(req, '/', 'naive', 8).referer, undefined);
  req.headers.referer = 'http://127.0.0.1:9560/private?nds-acceptance=bad%20tag';
  assert.deepEqual(staticRequestContext(req, '/', 'naive', 9).referer, { path: 'other-local-path' });
});

test('稳定资源只合并字节一致的assets，保留当前HTML与配置并拒绝同名冲突', async () => {
  const base = await mkdtemp('.workbuddy/stable-assets-test-');
  const roots = ['naive', 'antd'].map(ui => path.join(base, ui));
  const destination = path.join(base, 'serve');
  for (const directory of [...roots, destination]) await mkdir(directory + '/assets', { recursive: true });
  await writeFile(destination + '/index.html', 'current HTML');
  await writeFile(destination + '/config.js', 'current config');
  for (const [i, root] of roots.entries()) {
    await writeFile(root + '/assets/common.js', 'shared');
    await writeFile(root + '/assets/ui-' + i + '.js', 'ui' + i);
    await writeFile(root + '/index.html', 'different' + i);
  }
  const record = await prepareStableAssets(roots, destination);
  assert.equal(record.files.length, 3);
  assert.equal(await readFile(destination + '/index.html', 'utf8'), 'current HTML');
  assert.equal(await readFile(destination + '/config.js', 'utf8'), 'current config');
  assert.equal(await readFile(destination + '/assets/ui-1.js', 'utf8'), 'ui1');
  assert.deepEqual(record.files.find(file => file.path === 'assets/common.js').sources, [0, 1]);
  await writeFile(roots[1] + '/assets/common.js', 'conflict');
  const empty = path.join(base, 'rejected');
  await mkdir(empty);
  await assert.rejects(prepareStableAssets(roots, empty), /Conflicting frozen asset/u);
  assert.deepEqual(await readdir(empty), []);
});
