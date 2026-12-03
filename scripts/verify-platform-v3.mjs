import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, stop, waitReady } from './distribution/process.mjs';
import { platformProfile } from './platform-profile-v3.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const { profile: platform, base } = await platformProfile();
const prep = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
assert.equal(prep.artifact.sha256, platform.sha256);
assert.equal(prep.artifact.version, platform.version);
const record = {
  version: 1,
  date: platform.date ?? '2026-11-16',
  sha256: prep.artifact.sha256,
  phases: [],
  completed: false
};
const logs = [];
function launch(file, args, cwd, name, env = process.env) {
  const log = createWriteStream(path.join(base, name + '.log'));
  logs.push(log);
  const child = spawn(process.execPath, [file, ...args], {
    cwd,
    env,
    detached: true,
    stdio: name === 'protocol' ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['ignore', 'pipe', 'pipe']
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  return child;
}
const protocol = launch('scripts/serve-entry-runtime-v3.mjs', [path.join(base, 'protocol.json')], root, 'protocol');
const stats = () => fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
let web, chrome;
try {
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  const generatedProbe = platform.separateBundleInstalls
    ? `for(const p of ['./src/api/index.ts','./src/api/factory.ts','./src/api/sample/index.ts','./src/api/sample/sample.ts'])await import(p);`
    : '';
  const probe = `import assert from 'node:assert/strict';let io=0,reads=0;globalThis.fetch=()=>{io++;throw new Error('Server I/O');};for(const p of ['','/core','/generated','/auth','/sse','/ws','/quasar'])await import('quasar-app-extension-nds-request-api'+p);${generatedProbe}const sdk=await import('quasar-app-extension-nds-request-api');assert.equal(sdk.getNdsRequestState(),'uninitialized');await assert.rejects(sdk.createNdsAPI({origins:[{tag:'backend',baseURL:'http://127.0.0.1:9560/runtime/'}],auth:{provider:(await import('quasar-app-extension-nds-request-api/auth')).createBearerAuthProvider({readSnapshot(){reads++;return {token:'synthetic-must-not-read'};}})}}),e=>e.errorCode==='API_PLATFORM_UNSUPPORTED');assert.equal(io,0);assert.equal(reads,0);console.log(JSON.stringify({safeImports:7,...(${Boolean(platform.separateBundleInstalls)}?{generatedImports:4}:{}),state:sdk.getNdsRequestState(),io,reads,diagnostic:'API_PLATFORM_UNSUPPORTED'}));`;
  await writeFile(path.join(prep.host, 'server-probe.mjs'), probe);
  record.serverProbe = JSON.parse(
    execFileSync(
      process.execPath,
      platform.separateBundleInstalls
        ? [
            '--import',
            pathToFileURL(
              createRequire(path.join(prep.host, 'node_modules/@quasar/app-vite/package.json')).resolve('tsx/esm')
            ).href,
            'server-probe.mjs'
          ]
        : ['server-probe.mjs'],
      { cwd: prep.host, encoding: 'utf8' }
    )
  );
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  for (const mode of ['dev', 'production']) {
    const before = await stats();
    if (mode === 'dev')
      web = launch(
        path.join(prep.host, 'node_modules/@quasar/app-vite/bin/quasar.js'),
        ['dev', '-m', 'ssr'],
        prep.host,
        'ssr-dev'
      );
    else
      web = launch('index.js', [], path.join(prep.host, 'dist/ssr'), 'ssr-production', {
        ...process.env,
        PORT: '9570'
      });
    await waitReady('http://127.0.0.1:9570', web);
    const response = await fetch('http://127.0.0.1:9570');
    const html = await response.text();
    await writeFile(path.join(base, mode + '.html'), html);
    assert.equal(response.status, 200);
    assert.match(html, />uninitialized</u);
    assert.match(html, />server-rendered</u);
    assert.ok(!html.includes('synthetic-global') && !/nds-[0-9a-f]{8}-[0-9a-f-]{27}/u.test(html));
    assert.equal(
      (await stats()).totalProtocolHttp ?? (await stats()).requests.length,
      before.totalProtocolHttp ?? before.requests.length
    );
    const client = chrome.client;
    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    const warnings = [];
    const networkFailures = [];
    const listener = data => {
      if (data.sessionId !== sessionId) return;
      if (data.method === 'Network.loadingFailed') networkFailures.push(data.params);
      if (data.method === 'Log.entryAdded') warnings.push(data.params.entry.text);
      if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text);
      if (data.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(data.params.type))
        warnings.push(data.params.args.map(a => a.value ?? a.description).join(' '));
    };
    client.listeners.add(listener);
    try {
      await client.send('Runtime.enable', {}, sessionId);
      await client.send('Page.enable', {}, sessionId);
      await client.send('Log.enable', {}, sessionId);
      await client.send('Network.enable', {}, sessionId);
      await client.send('Page.navigate', { url: 'http://127.0.0.1:9570' }, sessionId);
      let status = '';
      for (let i = 0; i < 200; i++) {
        status = await client.evaluate(sessionId, 'document.getElementById("ssr-state")?.textContent');
        if (status === 'client-complete' || status === 'failed') break;
        await pause(100);
      }
      const result = await client.evaluate(sessionId, 'document.getElementById("ssr-result")?.textContent');
      (record.observations ??= []).push({
        mode,
        status,
        result,
        errors,
        warnings,
        networkFailures,
        csp: response.headers.get('content-security-policy')
      });
      assert.equal(status, 'client-complete', result);
      assert.deepEqual(errors, []);
      assert.ok(
        warnings.every(
          text => text === 'Failed to load resource: the server responded with a status of 422 (Unprocessable Entity)'
        ),
        JSON.stringify(warnings)
      );
      const parsed = JSON.parse(result);
      for (const k of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(parsed[k], true);
      record.phases.push({
        mode,
        htmlStatus: 200,
        serverState: 'uninitialized',
        serverProtocolCalls: 0,
        result: parsed,
        errors,
        warnings
      });
    } finally {
      client.listeners.delete(listener);
      await client.send('Target.closeTarget', { targetId });
    }
    await stop(web);
    web = undefined;
  }
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  if (web) await stop(web);
  await chrome?.stop();
  if (protocol.connected) {
    protocol.send('finish-rl30');
    await new Promise(resolve => protocol.once('close', resolve));
  } else await stop(protocol);
  for (const log of logs) log.end();
  record.stopped = true;
  record.network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
  await writeFile(path.join(base, 'ssr-result.json'), JSON.stringify(record, null, 2) + '\n');
  await writeFile(path.join(base, 'ssr-network.json'), JSON.stringify(record.network, null, 2) + '\n');
}
console.log(
  JSON.stringify({
    completed: record.completed,
    phases: record.phases.map(p => p.mode),
    http: record.network.requests.length,
    ws: record.network.upgrades
  })
);
