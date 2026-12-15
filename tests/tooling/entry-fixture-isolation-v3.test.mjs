import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { validateSafariNavigation } from '../../scripts/verification/browser/safari-session-v3.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
test('Safari会话只接受本机验收origin或空白页，拒绝凭据和外部地址', () => {
  for (const url of ['about:blank', 'http://127.0.0.1:9560', 'http://127.0.0.1:9560/a?test=1'])
    assert.doesNotThrow(() => validateSafariNavigation(url));
  for (const url of [
    'https://example.com',
    'file:///etc/passwd',
    'http://127.0.0.1:9560@external.test/',
    'http://user:pass@127.0.0.1:9560/',
    'http://127.0.0.1/'
  ])
    assert.throws(() => validateSafariNavigation(url));
});
test('非法Safari对照参数在打开浏览器前拒绝', () => {
  for (const flags of [
    ['--unknown'],
    ['--naive-only', '--antd-only'],
    ['--naive-only', '--antd-first'],
    ['--between-ui=1'],
    ['--between-ui=0', '--between-ui=15000'],
    ['--between-ui=0', '--naive-only'],
    ['--between-ui=40000', '--ui-navigation'],
    ['--trace-documents'],
    ['--trace-native-404'],
    ['--ui-navigation', '--webdriver-shared'],
    ['--defer-frame'],
    ['--delay-root'],
    ['--unique-parent-navigation', '--unique-navigation'],
    ['--unique-frame-navigation', '--unique-parent-navigation'],
    ['--trace-documents', '--trace-static'],
    ['--trace-context'],
    ['--stable-assets'],
    ['--dependency-diagnostics'],
    ['--antd-only', '--antd-first'],
    ['--fresh-origin', '--fresh-origin'],
    ['--webdriver-shared', '--webdriver-fresh'],
    ['--repeat=0'],
    ['--repeat=10'],
    ['--webdriver-retain-tabs'],
    ['--webdriver-fresh', '--webdriver-retain-tabs'],
    ['--repeat=2', '--repeat=3'],
    ['--webdriver-endpoint=http://127.0.0.1:9588'],
    ['--webdriver-shared', '--webdriver-endpoint=http://external.test:9588'],
    ['--webdriver-fresh', '--webdriver-endpoint=http://127.0.0.1:9588', '--webdriver-endpoint=http://127.0.0.1:9589']
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/run-templ-rl30-safari-v3.mjs', 'joint-20261204', 'alpha.13', ...flags],
      { encoding: 'utf8' }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /AssertionError/u);
  }
});

test('推测加载延迟只接受预登记的有界窗口，非法组合不采样或打开浏览器', { skip: process.platform !== 'darwin' }, () => {
  for (const flags of [
    ['--consume-after=-1'],
    ['--consume-after=1'],
    ['--consume-after=15001'],
    ['--consume-after=0', '--consume-after=15000'],
    ['--unknown']
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/verification/browser/verify-speculative-probe-v3.mjs', '.workbuddy/unused/speculative-invalid', 'no-store', '1', ...flags],
      { encoding: 'utf8' }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /AssertionError/u);
    assert.doesNotMatch(result.stderr, /Only the identified WebKit/u);
  }
});

test('非法监听端口在启动服务前拒绝', async () => {
  const base = await mkdtemp('.workbuddy/fixture-port-');
  const profile = path.join(base, 'profile.json');
  for (const listenPort of [-1, 65536, 1.5, '0']) {
    await writeFile(profile, JSON.stringify({ output: base, listenPort }));
    const result = spawnSync(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid fixture port/u);
  }
});

test('独立回环 origin 隔离静态资源，缺文件不得成功响应，保留有界摘要', { timeout: 20000 }, async () => {
  const children = [],
    origins = [],
    outputs = [];
  try {
    for (const ui of ['naive', 'antd']) {
      const base = await mkdtemp('.workbuddy/fixture-origin-');
      outputs.push(base);
      await mkdir(path.join(base, 'dist/assets'), { recursive: true });
      await writeFile(path.join(base, 'dist/index.html'), '<title>' + ui + '</title>');
      await writeFile(path.join(base, 'dist/assets', ui + '.js'), 'export const ui=' + JSON.stringify(ui));
      const profile = path.join(base, 'profile.json');
      await writeFile(
        profile,
        JSON.stringify({ output: base, listenPort: 0, traceStaticRequests: true, staticConnectionClose: ui === 'antd' })
      );
      const child = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], {
        stdio: ['ignore', 'pipe', 'pipe']
      });
      const closed = once(child, 'close');
      children.push({ child, closed });
      const [message] = await once(child.stdout, 'data');
      const origin = JSON.parse(String(message)).url;
      assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/u);
      origins.push(origin);
      const root = await fetch(origin);
      assert.equal(root.status, 200);
      assert.equal(root.headers.get('access-control-allow-origin'), origin);
      assert.equal(await root.text(), '<title>' + ui + '</title>');
      const own = await fetch(origin + '/assets/' + ui + '.js');
      assert.equal(own.status, 200);
      assert.equal(own.headers.get('connection') === 'close', ui === 'antd');
      assert.equal(await own.text(), 'export const ui=' + JSON.stringify(ui));
      const control = await fetch(origin + '/control/state');
      assert.notEqual(control.headers.get('connection'), 'close');
      await control.json();
      const missing = await fetch(origin + '/assets/missing.js');
      assert.equal(missing.status, 404);
      assert.equal(missing.headers.get('content-type'), 'text/plain');
      assert.equal(await missing.text(), 'Fixture failure');
    }
    assert.notEqual(origins[0], origins[1]);
    const sibling = await fetch(origins[1] + '/assets/naive.js');
    assert.equal(sibling.status, 404);
    await sibling.text();
    for (let i = 0; i < 270; i++) await (await fetch(origins[0] + '/absent-' + i)).text();
  } finally {
    for (const { child } of children) child.kill('SIGTERM');
    await Promise.all(children.map(({ closed }) => closed));
  }
  for (const base of outputs) {
    const net = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
    assert.ok(net.staticRequests.length <= 256 && net.staticResponses.length <= 256);
    assert.ok(
      net.staticResponses.some(
        row => row.status === 404 && row.error === 'ENOENT' && row.sha256 === hash('Fixture failure')
      )
    );
    assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
  }
});
