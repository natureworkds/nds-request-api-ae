import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import install from '../../ae/src/install.js';
import uninstall from '../../ae/src/uninstall.js';
import extension from '../../ae/src/index.js';
import { inspectHostConfig, ensureHostConfig } from '../../ae/src/runtime/host-config.js';
import { registerBoot, bootPath } from '../../ae/src/runtime/extension-boot.js';
async function host(run, ts = true) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds install with spaces ')),
    logs = [];
  const api = {
    appDir: root,
    resolve: { src: x => path.join(root, 'src', x) },
    hasTypescript: async () => ts,
    logger: { log: x => logs.push(x) }
  };
  try {
    return await run({ root, api, logs });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
test('install/invoke uses TS or JS exclusive template creation and preserves existing bytes', async () => {
  for (const ts of [true, false])
    await host(async ({ api, root, logs }) => {
      await install(api);
      const result = await inspectHostConfig(api);
      assert.equal(path.extname(result.file), ts ? '.ts' : '.js');
      const bytes = await readFile(result.file, 'utf8');
      assert.match(bytes, /origins: \[\]/);
      assert.ok(!bytes.includes('token:'));
      await writeFile(result.file, 'throw new Error("host module must not execute in Node");');
      await install(api);
      assert.equal(await readFile(result.file, 'utf8'), 'throw new Error("host module must not execute in Node");');
      await assert.rejects(readFile(path.join(root, 'nds-api.config.json')), { code: 'ENOENT' });
      assert.ok(logs.some(line => line.includes('保留')));
    }, ts);
});
test('parallel invokes preserve one file rather than overwriting it', () =>
  host(async ({ api }) => {
    const results = await Promise.all(Array.from({ length: 6 }, () => ensureHostConfig(api)));
    assert.equal(results.filter(r => r.created).length, 1);
    assert.equal(new Set(results.map(r => r.file)).size, 1);
  }));
test('a host configuration created while TS detection waits is preserved', () =>
  host(async ({ api, root }) => {
    api.hasTypescript = async () => {
      await mkdir(path.join(root, 'src'));
      await writeFile(path.join(root, 'src/nds-request.config.js'), 'user-created-while-install-waited');
      return true;
    };
    const result = await ensureHostConfig(api);
    assert.equal(result.created, false);
    assert.equal(path.extname(result.file), '.js');
    await assert.rejects(readFile(path.join(root, 'src/nds-request.config.ts')), { code: 'ENOENT' });
  }));
test('both suffixes, directory and symlink are diagnosed and never deleted', () =>
  host(async ({ root, api }) => {
    await mkdir(path.join(root, 'src'));
    const ts = path.join(root, 'src/nds-request.config.ts'),
      js = path.join(root, 'src/nds-request.config.js');
    await writeFile(ts, 'TS');
    await writeFile(js, 'JS');
    await assert.rejects(ensureHostConfig(api), { code: 'NDS_RUNTIME_CONFIG_AMBIGUOUS' });
    assert.equal(await readFile(ts, 'utf8'), 'TS');
    assert.equal(await readFile(js, 'utf8'), 'JS');
    await rm(js);
    await rm(ts);
    await mkdir(ts);
    await assert.rejects(ensureHostConfig(api), { code: 'NDS_RUNTIME_CONFIG_INVALID' });
    await rm(ts, { recursive: true });
    await writeFile(path.join(root, 'user.txt'), 'kept');
    let fileLinked = true;
    try {
      await symlink('../user.txt', ts);
    } catch (error) {
      if (process.platform !== 'win32' || error?.code !== 'EPERM') throw error;
      fileLinked = false;
      await mkdir(path.join(root, 'user-dir'));
      await symlink(path.join(root, 'user-dir'), ts, 'junction');
    }
    await assert.rejects(ensureHostConfig(api), { code: 'NDS_RUNTIME_CONFIG_INVALID' });
    if (fileLinked) assert.equal(await readFile(ts, 'utf8'), 'kept');
    assert.equal(await readFile(path.join(root, 'user.txt'), 'utf8'), 'kept');
  }));
test('outside src or a parent symlink cannot redirect creation outside host', () =>
  host(async ({ root, api }) => {
    const outside = await mkdtemp(path.join(tmpdir(), 'nds outside '));
    try {
      await assert.rejects(ensureHostConfig({ ...api, resolve: { src: () => outside } }), {
        code: 'NDS_RUNTIME_CONFIG_OUTSIDE_HOST'
      });
      await symlink(outside, path.join(root, 'src'), process.platform === 'win32' ? 'junction' : 'dir');
      await assert.rejects(ensureHostConfig(api), { code: 'NDS_RUNTIME_CONFIG_OUTSIDE_HOST' });
      await assert.rejects(readFile(path.join(outside, 'nds-request.config.ts')), { code: 'ENOENT' });
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  }));
test('index registers only client boot and stage checks; prepare never imports host setup', () =>
  host(async ({ api, root }) => {
    const hooks = {},
      versions = [];
    extension({
      ...api,
      compatibleWith: (...v) => versions.push(v),
      extendQuasarConf: f => (hooks.conf = f),
      extendViteConf: f => (hooks.vite = f),
      beforeDev: f => (hooks.dev = f),
      beforeBuild: f => (hooks.build = f)
    });
    assert.equal(versions.length, 3);
    const conf = { boot: ['before', 'after'] };
    hooks.conf(conf);
    assert.deepEqual(conf.boot.at(-1), { path: bootPath, server: false });
    const vite = {};
    hooks.vite(vite);
    assert.deepEqual(vite.optimizeDeps.exclude, ['quasar-app-extension-nds-request-api']);
    await assert.rejects(hooks.dev(), { code: 'NDS_RUNTIME_CONFIG_MISSING' });
    await mkdir(path.join(root, 'src'));
    await writeFile(path.join(root, 'src/nds-request.config.ts'), 'throw new Error("must not load TS");');
    await hooks.dev();
    await hooks.build();
  }));
test('boot normalization keeps first explicit position, removes equivalent duplicates and rejects conflicts', () => {
  const absolute = new URL('../../ae/dist/client/quasar-boot.js', import.meta.url).pathname.replaceAll('/', '\\');
  const nativeBoot = fileURLToPath(new URL('../../ae/dist/client/quasar-boot.js', import.meta.url));
  const swappedDrive = nativeBoot.replace(
    /^([A-Za-z]):/u,
    (_, d) => `${d === d.toUpperCase() ? d.toLowerCase() : d.toUpperCase()}:`
  );
  const conf = {
    boot: [
      'first',
      { path: bootPath + '.js' },
      'last',
      'quasar-app-extension-nds-request-api/quasar/boot',
      { path: '~' + absolute, server: false },
      { path: '~' + swappedDrive, server: false }
    ]
  };
  registerBoot(conf);
  registerBoot(conf);
  assert.deepEqual(conf.boot, ['first', { path: bootPath, server: false }, 'last']);
  for (const bad of [
    { path: bootPath, server: true },
    { path: bootPath, client: false }
  ])
    assert.throws(() => registerBoot({ boot: [bootPath, bad] }), /客户端/);
});
test('uninstall hook preserves config, generated API, baseline and user files', () =>
  host(async ({ root, api }) => {
    const files = [
      'src/nds-request.config.ts',
      'src/api/orders/index.ts',
      '.nds-api/baseline/orders/spec.json',
      '.nds-api/reports/orders.json',
      'user.txt'
    ];
    for (const f of files) {
      await mkdir(path.dirname(path.join(root, f)), { recursive: true });
      await writeFile(path.join(root, f), f);
    }
    await uninstall(api);
    for (const f of files) assert.equal(await readFile(path.join(root, f), 'utf8'), f);
  }));

test('published boot uses the literal Vite HMR registration syntax', async () => {
  const text = await readFile(new URL('../../ae/dist/client/quasar-boot.js', import.meta.url), 'utf8');
  assert.match(text, /import\.meta\.hot\.accept\(['"]@\/nds-request\.config['"]/u);
  assert.match(text, /import\.meta\.hot\.dispose\(/u);
});
