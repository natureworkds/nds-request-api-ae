import assert from 'node:assert/strict';
import { pause } from '../../cdp-profile-v3.mjs';

export async function lifecycleBrowser(chrome, state, change) {
  const c = chrome.client,
    results = [];
  async function until(test) {
    const deadline = Date.now() + 60000;
    while (!(await test())) {
      assert.ok(Date.now() < deadline, 'Lifecycle condition timed out');
      await pause(100);
    }
  }
  const text = (s, id) =>
    c.evaluate(s, 'document.querySelector(' + JSON.stringify('[data-testid="' + id + '"]') + ')?.textContent?.trim()');
  const click = (s, label) =>
    c.evaluate(
      s,
      '[...document.querySelectorAll("button")].find(n=>n.textContent.trim()===' +
        JSON.stringify(label) +
        ').click(); true'
    );
  const urls = s =>
    c.evaluate(
      s,
      'performance.getEntriesByType("resource").map(e=>e.name).filter(u=>u.includes("nds-request.config."))'
    );
  for (const host of state.hosts) {
    const kind = host.ts ? 'ts' : 'js';
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    await c.send('Runtime.enable', {}, s);
    await c.send('Page.enable', {}, s);
    await c.send('Page.navigate', { url: host.url }, s);
    await until(async () => (await text(s, 'state')) === 'ready');
    const initial = await text(s, 'instance');
    await c.evaluate(s, 'window.__lifecycleSentinel="keep-page"; true');
    await click(s, 'Read generated API');
    await until(async () => (await text(s, 'result')) === 'v1');
    await click(s, 'Create isolated instance');
    await until(async () => (await text(s, 'isolated')) === 'isolated');
    async function changed(version) {
      const before = await text(s, 'instance');
      await change(kind, version);
      await until(async () => (await text(s, 'configuring')) === version);
      await until(async () => {
        await click(s, 'Inspect instance');
        return (await text(s, 'instance')) !== 'none' && (await text(s, 'instance')) !== before;
      });
      await click(s, 'Read generated API');
      await until(async () => (await text(s, 'result')) === version);
      assert.equal(await text(s, 'previous'), 'destroyed');
      assert.equal(await c.evaluate(s, 'window.__lifecycleSentinel'), 'keep-page');
      assert.equal(await text(s, 'isolated'), 'isolated');
      return await text(s, 'instance');
    }
    const v2 = await changed('v2');
    assert.notEqual(v2, initial);
    await change(kind, 'slow');
    await until(async () => (await text(s, 'configuring')) === 'slow');
    const v3 = await changed('v3');
    assert.notEqual(v3, v2);
    await click(s, 'Release slow configure');
    await pause(500);
    await click(s, 'Read generated API');
    await pause(200);
    assert.equal(await text(s, 'result'), 'v3');
    assert.equal(await text(s, 'instance'), v3);
    const beforeDestroy = (await (await fetch('http://127.0.0.1:' + state.backendPort + '/fixture-stats')).json())
      .requests.length;
    await click(s, 'Destroy default');
    await click(s, 'Read generated API');
    await until(async () => (await text(s, 'error')) === 'API_DEFAULT_NOT_READY');
    assert.equal(await text(s, 'instance'), 'none');
    assert.equal(
      (await (await fetch('http://127.0.0.1:' + state.backendPort + '/fixture-stats')).json()).requests.length,
      beforeDestroy
    );
    await click(s, 'Read isolated API');
    await pause(200);
    assert.equal(await text(s, 'isolated'), 'isolated');
    await change(kind, 'manual');
    // A boot-list change restarts Quasar; manual mode is intentionally verified after reload.
    await until(async () => {
      try {
        return (await fetch(host.url)).ok;
      } catch {
        return false;
      }
    });
    await pause(1000);
    await c.send('Page.navigate', { url: host.url }, s);
    await until(async () => (await text(s, 'state')) === 'ready');
    await click(s, 'Read generated API');
    await until(async () => (await text(s, 'result')) === 'manual');
    const manual = await text(s, 'instance'),
      beforeUrls = await urls(s);
    await c.evaluate(s, 'window.__lifecycleSentinel="manual-owned"; true');
    await change(kind, 'manual-touch');
    await until(async () => (await urls(s)).some(u => u.includes('?t=') && !beforeUrls.includes(u)));
    await click(s, 'Inspect instance');
    assert.equal(await text(s, 'instance'), manual);
    assert.equal(await c.evaluate(s, 'window.__lifecycleSentinel'), 'manual-owned');
    await click(s, 'Read generated API');
    await pause(200);
    assert.equal(await text(s, 'result'), 'manual');
    const configurationLoads = await urls(s);
    results.push({
      kind,
      initial,
      v2,
      v3,
      oldDestroyed: true,
      pagePreserved: true,
      slowReplaced: true,
      lateStayedV3: true,
      destroyNoRequest: true,
      isolatedSurvived: true,
      manual,
      manualTouchInstance: await text(s, 'instance'),
      configurationLoads
    });
    await c.send('Target.closeTarget', { targetId });
  }
  return results;
}
