import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, cp, copyFile, symlink, realpath } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { platformProfile } from './platform-profile-v3.mjs';
import { installBundleHost } from './platform-bundle-host-v3.mjs';
import { root, stop, waitReady } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const { profile: platform, base: parent } = await platformProfile();
const prep = JSON.parse(await readFile(path.join(parent, 'prepare.json'), 'utf8'));
const first = process.argv[2];
const profile = first && !first.startsWith('--') ? JSON.parse(await readFile(first, 'utf8')) : {};
if (profile.date) assert.match(profile.date, /^\d{4}-\d{2}-\d{2}$/u);
assert.equal(prep.artifact.sha256, platform.sha256);
assert.equal(prep.artifact.version, platform.version);
assert.match(profile.output ?? 'bundles', /^[a-z0-9-]+$/u);
const base = path.join(parent, profile.output ?? 'bundles');
await mkdir(base);
const q = await realpath(path.join(prep.host, 'node_modules/@quasar/app-vite/package.json'));
const { build } = await import(pathToFileURL(createRequire(q).resolve('vite')).href);
const record = {
  version: 1,
  date: profile.date ?? platform.date ?? '2026-11-16',
  sha256: prep.artifact.sha256,
  builds: [],
  installations: [],
  completed: false
};
if (profile.omitLegacy)
  record.omittedLegacy = 'Original frozen 2.0.0 archive unavailable; compatibility checks unverified';
for (const name of ['child-a', 'child-b', ...(profile.legacy ? ['legacy'] : []), 'shell']) {
  const folder = path.join(base, name);
  await mkdir(path.join(folder, 'src'), { recursive: true });
  if (platform.separateBundleInstalls && name !== 'legacy') {
    const installation = await installBundleHost(folder, prep, path.join(base, 'logs', name), {
      frozenLockfile: platform.installFrozenLockfile,
      offline: platform.installOffline
    });
    record.installations.push(installation);
    await writeFile(
      path.join(base, 'installation-progress.json'),
      JSON.stringify(record.installations, null, 2) + '\n'
    );
  } else {
    await symlink(path.join(prep.host, 'node_modules'), path.join(folder, 'node_modules'), 'dir');
    await writeFile(path.join(folder, 'package.json'), '{"type":"module"}\n');
    await cp(path.join(prep.host, 'src/api'), path.join(folder, 'src/api'), { recursive: true });
  }
  if (name === 'legacy') {
    assert.match(profile.legacy, /^\.workbuddy\/[a-z0-9/.-]+\.tgz$/u);
    assert.ok(!profile.legacy.split('/').includes('..'));
    const archive = path.join(root, profile.legacy);
    const bytes = await readFile(archive);
    const digest = createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest, '15dc8cca287873ae4ecbe17062b736b5015e34a6f76f0d0f458bca0329d8efc1');
    const names = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    assert.ok(names.every(n => n.startsWith('package/') && !n.split('/').includes('..')));
    const types = execFileSync('tar', ['-tvzf', archive], { encoding: 'utf8' }).trim().split('\n');
    assert.ok(
      types.every(n => ['-', 'd'].includes(n[0])),
      'Legacy fixture must not contain links'
    );
    execFileSync('tar', ['-xzf', archive, '-C', folder]);
    const metadata = JSON.parse(await readFile(path.join(folder, 'package/package.json'), 'utf8'));
    assert.equal(metadata.version, '2.0.0');
    const installed = JSON.parse(await readFile(path.join(prep.installed, 'package.json'), 'utf8'));
    assert.equal(metadata.dependencies.ky, installed.dependencies.ky);
    const ky = createRequire(path.join(prep.installed, 'package.json')).resolve('ky');
    await symlink(path.dirname(prep.installed), path.join(folder, 'package/node_modules'), 'dir');
    assert.equal(
      await realpath(createRequire(path.join(folder, 'package/package.json')).resolve('ky')),
      await realpath(ky)
    );
    const module = 'package/dist/client/core/api.js';
    assert.deepEqual(await readFile(path.join(folder, module)), execFileSync('tar', ['-xOf', archive, module]));
    record.legacy = {
      file: profile.legacy,
      sha256: digest,
      version: metadata.version,
      moduleSha256: createHash('sha256')
        .update(await readFile(path.join(folder, module)))
        .digest('hex'),
      borrowedKyVersion: installed.dependencies.ky,
      borrowedKyEntrySha256: createHash('sha256')
        .update(await readFile(ky))
        .digest('hex')
    };
    await writeFile(
      path.join(folder, 'src/main.ts'),
      "import {NdsAPI} from '../package/dist/client/core/api.js';\nimport {runtimeVersion} from '../package/dist/client/version.js';\nexport function makeLegacy(){const instance=new NdsAPI({origins:[{tag:'backend',baseURL:'http://127.0.0.1:9560/runtime/'}]});return {instance,version:runtimeVersion,active:()=>instance.getActiveCount(),close:()=>instance.destroy()};}\n"
    );
  } else {
    const source =
      name === 'shell' ? (profile.shell ?? 'platform-shell-v3.ts.txt') : (profile.child ?? 'platform-child-v3.ts.txt');
    assert.match(source, /^[a-z0-9-]+\.ts\.txt$/u);
    await copyFile(path.join(root, 'tests/fixtures', source), path.join(folder, 'src/main.ts'));
    if (name === 'shell' && profile.omitLegacy) {
      const file = path.join(folder, 'src/main.ts');
      let text = await readFile(file, 'utf8');
      const start = text.indexOf('  const old=makeLegacy();');
      const ending = '}finally{old.close();}';
      const end = text.indexOf(ending, start);
      assert.ok(start >= 0 && end > start, 'Ownership fixture legacy boundary changed');
      text =
        text.slice(0, start) +
        "  details.compatibility.push({status:'unverified',reason:'Original 2.0.0 archive unavailable'});" +
        text.slice(end + ending.length);
      text = text.replace("import {makeLegacy} from 'legacy';", '').replace('legacyRejected:true,', '');
      await writeFile(file, text);
    }
    if (name !== 'shell') await copyFile(path.join(folder, 'src/main.ts'), path.join(folder, 'src/child.ts'));
    if (name === 'shell' && profile.support) {
      assert.match(profile.support, /^[a-z0-9-]+\.ts\.txt$/u);
      await copyFile(path.join(root, 'tests/fixtures', profile.support), path.join(folder, 'src/support.ts'));
    }
  }
  await writeFile(
    path.join(folder, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          paths: {
            'child-a': ['../child-a/src/child.ts'],
            'child-b': ['../child-b/src/child.ts'],
            legacy: ['../legacy/src/main.ts']
          }
        },
        include: ['src']
      },
      null,
      2
    )
  );
  const types = await command(folder, ['exec', 'tsc', '-p', 'tsconfig.json'], path.join(base, 'logs'));
  const builder =
    platform.separateBundleInstalls && name !== 'legacy'
      ? (await import(pathToFileURL(record.installations.find(i => i.folder === folder).viteEntry).href)).build
      : build;
  await builder({
    root: folder,
    configFile: false,
    logLevel: 'warn',
    build: {
      target: 'es2022',
      minify: true,
      lib: { entry: path.join(folder, 'src/main.ts'), formats: ['es'], fileName: () => name + '.js' },
      rollupOptions: {
        external: name === 'shell' ? ['child-a', 'child-b', 'legacy'] : [],
        output: {
          inlineDynamicImports: true,
          paths: { 'child-a': '/child-a.js', 'child-b': '/child-b.js', legacy: '/legacy.js' }
        }
      }
    }
  });
  const file = path.join(folder, 'dist', name + '.js'),
    bytes = await readFile(file);
  if (name !== 'legacy')
    assert.ok(bytes.includes(Buffer.from('nds-api.instance-state/1')), 'SDK must be inside each independent bundle');
  record.builds.push({
    name,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    types: { code: types.code, log: types.file }
  });
}
if (process.argv.includes('--build-only')) {
  record.built = true;
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
  console.log('Independent installations, generated APIs, types and bundles prepared');
  process.exit(0);
}
const available = new Map();
for (const b of record.builds)
  available.set('/' + b.name + '.js', await readFile(path.join(base, b.name, 'dist', b.name + '.js')));
const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html');
    res.end(
      '<!doctype html><title>Independent bundles</title><p id="status">loading</p><script type="module" src="/shell.js"></script>'
    );
    return;
  }
  const bytes = available.get(req.url);
  if (!bytes) return res.writeHead(404).end();
  res.setHeader('content-type', 'text/javascript');
  res.end(bytes);
});
await new Promise(resolve => server.listen(9570, '127.0.0.1', resolve));
const log = createWriteStream(path.join(base, 'protocol.log'));
const protocol = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', path.join(parent, 'protocol.json')], {
  cwd: root,
  env: process.env,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe']
});
protocol.stdout.pipe(log);
protocol.stderr.pipe(log);
let chrome;
try {
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  const c = chrome.client;
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  record.exceptions = [];
  const listen = data => {
    if (data.sessionId === sessionId && data.method === 'Runtime.exceptionThrown')
      record.exceptions.push(data.params.exceptionDetails.text);
  };
  c.listeners.add(listen);
  await c.send('Runtime.enable', {}, sessionId);
  await c.send('Page.enable', {}, sessionId);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:9570' }, sessionId);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(sessionId, 'typeof window.platformRun === "function"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready, 'Independent modules not loaded');
  record.result = await c.evaluate(sessionId, 'window.platformRun()');
  record.diagnostics = await c.evaluate(sessionId, 'window.platformDiagnostics');
  assert.deepEqual(record.exceptions, []);
  for (const [k, v] of Object.entries(record.result)) if (k !== 'reads' && k !== 'ids') assert.equal(v, true, k);
  assert.equal(new Set(record.result.ids).size, profile.expectedIds ?? 4);
  for (let i = 0; i < 100; i++) {
    record.network = await fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
    if (['activeHttp', 'activeSse', 'activeWs'].every(k => record.network[k] === 0)) break;
    await pause(20);
  }
  for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(record.network[k], 0);
  await c.send('Target.closeTarget', { targetId });
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await chrome?.stop();
  await stop(protocol);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  log.end();
  record.stopped = true;
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  JSON.stringify({
    completed: record.completed,
    builds: record.builds,
    http: record.network.requests.length,
    result: record.result
  })
);
