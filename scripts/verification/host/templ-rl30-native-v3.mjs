import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { auditClientTarball } from '../../distribution/audit.mjs';
import { startOwnedBrowser } from '../browser/native-browser-process-v3.mjs';
import { alpha11, hash } from '../resources/resource-matrix-candidate-v3.mjs';
import { observeRl30Module } from '../browser/rl30-module-diagnostics-v3.mjs';
import { prepareStableAssets } from '../browser/rl30-stable-assets-v3.mjs';
import { acquireNativeFixtureLane } from '../browser/native-fixture-lane-v3.mjs';

export async function openRl30Browser(executable, args) {
  const browser = await startOwnedBrowser(executable, args, { stdio: ['ignore', 'ignore', 'inherit'] });
  return browser.stop;
}

export async function runNativeRl30(browser) {
  const release = await acquireNativeFixtureLane();
  try {
    return await runOwnedNativeRl30(browser);
  } finally {
    await release();
  }
}

async function runOwnedNativeRl30(browser) {
  assert.equal(process.version, 'v22.22.2');
  const source = browser.source ?? '.workbuddy/dev16-alpha11-rl30-joint';
  const out = await mkdtemp('.workbuddy/dev16-rl30-' + browser.id + '-');
  console.log(out);
  const json = async file => JSON.parse(await readFile(file, 'utf8'));
  const save = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  const history = browser.source ? undefined : await json('docs/verification/dev16-alpha11-templ-rl30-20261124.json');
  const expected = browser.candidate ?? alpha11;
  const pkg = 'quasar-app-extension-nds-request-api';
  // NDS_CANDIDATE_TARBALL lets an unlocked candidate (not yet in templ/vendor) be audited; SHA256 is still enforced below.
  const archive = await auditClientTarball(
    process.env.NDS_CANDIDATE_TARBALL ?? '../nds-web-templ/vendor/nds-request-api-' + expected.version + '.tgz'
  );
  assert.equal(archive.sha256, expected.sha256);
  const candidate = await json(source + '/candidate.json');
  if (!browser.source) assert.deepEqual(candidate, history.candidate);
  assert.equal(candidate.sha256, expected.sha256);
  assert.equal(candidate.modules, 69);
  assert.equal(candidate.generated, hash(await readFile(path.join(source, 'host/src/api/sample/sample.ts'))));
  if (history) assert.equal(history.candidate.sha256, archive.sha256);
  assert.equal(archive.version, expected.version);
  assert.equal(Object.keys(archive.hashes).length, 69);
  for (const [file, expected] of Object.entries(archive.hashes))
    assert.equal(hash(await readFile(path.join(source, 'host/node_modules', pkg, file))), expected);
  const uiOrder = browser.uiOrder ?? ['naive', 'antd'];
  assert.ok(browser.betweenUiMs === undefined || [0, 15000, 40000].includes(browser.betweenUiMs));
  assert.ok(
    uiOrder.length > 0 &&
      uiOrder.every(ui => ['naive', 'antd'].includes(ui)) &&
      new Set(uiOrder).size === uiOrder.length
  );
  const record = {
    ...browser.metadata,
    candidate,
    uiOrder,
    freshOrigin: browser.freshOrigin === true,
    staticHosting: browser.stableAssets ? 'stable-union-assets' : 'switching-tree',
    documentInstrumentation: browser.traceDocuments === true,
    ...(browser.betweenUiMs !== undefined ? { betweenUiMs: browser.betweenUiMs, gaps: [] } : {}),
    runs: {}
  };
  async function run(ui) {
    const result = (record.runs[ui] = {});
    result.diagnostics = [];
    const dir = path.join(out, ui);
    await mkdir(dir);
    const dist = path.resolve(source, ui, 'dist');
    let dependencies = [];
    if (browser.dependencyDiagnostics) {
      const { browserModuleGraph } = await import('../browser/browser-module-graph-v3.mjs');
      const graph = await browserModuleGraph(dist);
      dependencies = graph.edges
        .filter(edge => edge.from === graph.entries[0] && edge.kind === 'static')
        .map(edge => '/' + edge.to);
    }
    result.indexHtmlSha256 = hash(await readFile(path.join(dist, 'index.html')));
    const expectedBuild = browser.source ? await json(path.join(source, ui, 'build.json')) : history.runs[ui];
    assert.equal(result.indexHtmlSha256, expectedBuild.indexHtmlSha256);
    await cp(dist, path.join(dir, 'dist'), { recursive: true });
    if (browser.stableAssets)
      result.stableAssets = await prepareStableAssets(
        ['naive', 'antd'].map(value => path.resolve(source, value, 'dist')),
        path.join(dir, 'dist')
      );
    const profile = path.join(dir, 'profile.json');
    await save(profile, {
      output: dir,
      controlPort: 9561,
      streamPressure: true,
      traceRequestContext: browser.traceRequestContext === true,
      traceDocuments: browser.traceDocuments === true,
      rootResponseDelayMs: browser.delayRoot ? 500 : 0,
      staticStage: ui,
      traceStaticRequests: browser.diagnostics === true || browser.traceStaticRequests === true,
      ...(browser.freshOrigin ? { listenPort: 0 } : {}),
      ...browser.profile
    });
    const fixture = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], {
      stdio: ['ignore', 'pipe', 'inherit', 'ipc']
    });
    const stopped = once(fixture, 'close');
    let origin = 'http://127.0.0.1:9560';
    const key = '/' + randomUUID();
    const reply = Promise.withResolvers();
    const collector = createServer(async (req, res) => {
      if (![key, key + '/diagnostics'].includes(req.url) || req.method !== 'POST' || req.headers.origin !== origin) {
        res.writeHead(403).end();
        return;
      }
      try {
        let text = '';
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 131072) throw new Error('Oversized observation');
        }
        const data = JSON.parse(text);
        res.setHeader('access-control-allow-origin', origin);
        res.writeHead(200).end();
        if (req.url === key + '/diagnostics') {
          if (result.diagnostics.length < 32) result.diagnostics.push(data);
        } else reply.resolve({ data, agent: req.headers['user-agent'] });
      } catch (error) {
        res.writeHead(400).end();
        reply.reject(error);
      }
    });
    let timer, closeBrowser;
    try {
      const [ready] = await Promise.race([
        once(fixture.stdout, 'data'),
        stopped.then(() => {
          throw new Error('Fixture stopped before ready');
        })
      ]);
      origin = JSON.parse(String(ready)).url;
      assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/u);
      result.origin = origin;
      collector.listen(0, '127.0.0.1');
      await once(collector, 'listening');
      const endpoint = 'http://127.0.0.1:' + collector.address().port + key;
      const page = 'rl30-' + ui + '.html';
      const navigationTag = browser.uniqueNavigation ? randomUUID() : undefined;
      const parentTag = navigationTag ?? (browser.uniqueParent ? randomUUID() : undefined);
      const frameTag = navigationTag ?? (browser.uniqueFrame ? randomUUID() : undefined);
      const navigation = frameTag ? '?nds-acceptance=' + frameTag : '';
      const parentNavigation = parentTag ? '?nds-acceptance=' + parentTag : '';
      if (navigationTag) result.navigationTag = navigationTag;
      if (parentTag) result.parentNavigationTag = parentTag;
      if (frameTag) result.frameNavigationTag = frameTag;
      await writeFile(
        path.join(dir, 'dist', page),
        `<!doctype html><meta charset="utf-8"><title>RL30 · ${ui}</title>
<p id="status">正在运行 ${ui} 压力验证</p>${browser.deferFrame ? '' : `<iframe src="/${navigation}" style="width:95vw;height:80vh"></iframe>`}
<script type="module">
const frame=${browser.deferFrame ? "document.createElement('iframe')" : "document.querySelector('iframe')"},status=document.querySelector('#status');
${
  browser.diagnostics
    ? `const diagnostic=value=>fetch(${JSON.stringify(endpoint + '/diagnostics')},{method:'POST',body:JSON.stringify(value)}).catch(()=>{});
diagnostic({phase:'module-start',readyState:document.readyState});
addEventListener('error',event=>diagnostic({phase:'page-error',message:String(event.message).slice(0,256)}));
frame.addEventListener('load',()=>diagnostic({phase:'frame-load',checks:typeof frame.contentWindow.runChecks}));`
    : ''
}
${browser.deferFrame ? `await new Promise(r=>setTimeout(r,750));const quiet=await (await fetch('/control/state')).json();await diagnostic({phase:'before-iframe',staticResponses:quiet.staticResponses});frame.src=${JSON.stringify('/' + navigation)};document.body.append(frame);await diagnostic({phase:'iframe-attached'});` : ''}
let message;
try {
  for(let i=0;i<150 && typeof frame.contentWindow.runChecks!=='function';i++) await new Promise(r=>setTimeout(r,100));
  ${browser.diagnostics ? "diagnostic({phase:'checks-start',checks:typeof frame.contentWindow.runChecks});" : ''}
  message={value:await frame.contentWindow.runChecks()};
  ${browser.diagnostics ? "diagnostic({phase:'checks-complete'});" : ''}
} catch(e){message={failure:String(e),stack:String(e.stack)};}
try {
  const doc=frame.contentDocument;
  ${browser.traceDocuments ? 'const trace=frame.contentWindow.__ndsDocumentTrace;if(trace){await trace.flush();message.documentTrace={...trace.identity,stats:trace.stats};}' : ''}
  message.frameState={readyState:doc.readyState,visibility:doc.visibilityState,checks:typeof frame.contentWindow.runChecks,
    path:frame.contentWindow.location.pathname+frame.contentWindow.location.search,
    scripts:Array.from(doc.scripts).filter(s=>s.src).map(s=>new URL(s.src).pathname),
    preloads:Array.from(doc.querySelectorAll('link[rel="modulepreload"]')).map(s=>new URL(s.href).pathname)};
} catch(e){message.frameState={failure:String(e)};}
${browser.moduleDiagnostics ? `try { message.moduleProbe=await (${observeRl30Module.toString()})(frame,${JSON.stringify(dependencies)}); } catch(e) { message.moduleProbe={status:'observer-error',error:String(e).slice(0,512)}; }` : ''}
await fetch(${JSON.stringify(endpoint)},{method:'POST',body:JSON.stringify(message)});
status.textContent=message.failure||'验证已完成，可关闭本页';
</script>`
      );
      closeBrowser = await browser.open(origin + '/' + page + parentNavigation, dir);
      timer = setTimeout(() => reply.reject(new Error('No native browser result within 100 s')), 100000);
      const { data, agent } = await reply.promise;
      result.userAgent = agent;
      result.frameState = data.frameState;
      if (data.documentTrace) result.documentTrace = data.documentTrace;
      if (data.moduleProbe) result.moduleProbe = data.moduleProbe;
      assert.match(agent, browser.userAgent);
      if (data.failure) throw new Error(data.failure + ' ' + data.stack);
      result.result = data.value;
      assert.equal(result.result.uiLibrary, ui);
      const net = await (await fetch('http://127.0.0.1:9561/control/state')).json();
      result.network = {
        http: net.requests.length,
        ws: net.upgrades,
        active: [net.activeHttp, net.activeSse, net.activeWs]
      };
      assert.deepEqual(result.network, { http: 36, ws: 25, active: [0, 0, 0] });
      if (browser.profile?.initialSseByte) {
        result.initialSseWrites = net.pressure.initialSseWrites;
        result.preSentLfAcknowledged = net.pressure.preSentLfAcknowledged;
        assert.equal(result.preSentLfAcknowledged, 2);
      }
    } finally {
      clearTimeout(timer);
      try {
        await closeBrowser?.();
      } finally {
        if (collector.listening) {
          collector.closeAllConnections();
          await new Promise(resolve => collector.close(resolve));
        }
        if (fixture.connected) fixture.send('finish-rl30');
        await stopped;
        result.fixtureNetworkAtStop = await json(path.join(dir, 'network.json'));
      }
    }
  }
  for (const ui of uiOrder) {
    if (browser.betweenUiMs !== undefined && Object.keys(record.runs).length) {
      const started = performance.now();
      await new Promise(resolve => setTimeout(resolve, browser.betweenUiMs));
      record.gaps.push({
        from: Object.keys(record.runs).at(-1),
        to: ui,
        requestedMs: browser.betweenUiMs,
        actualMs: performance.now() - started
      });
    }
    try {
      await run(ui);
      console.log(ui, 'passed');
    } catch (error) {
      record.runs[ui].failure = error.message;
      if (error.safariSessionDiagnostics) record.runs[ui].sessionPreflight = error.safariSessionDiagnostics;
      console.error(ui, error.message);
      process.exitCode = 1;
    }
  }
  await save(path.join(out, 'summary.json'), record);
  return { out, record };
}
