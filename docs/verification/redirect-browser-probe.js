async function probe(page) {
  const results = await page.evaluate(async () => {
    const { a, b, c } = window.fixture;
    const rows = [];
    const headers = {
      Authorization: 'Bearer fixture-only',
      'X-API-Key': 'fixture-key-only',
      'Content-Type': 'application/json'
    };
    const body = '{"fixture":"body-only"}';
    const ky = (await import('/ky/index.js')).default;
    document.cookie = 'fixture-cookie=fixture-only; SameSite=Lax; Path=/';
    async function test(id, source, target, options = {}, client = 'fetch') {
      await fetch(a + '/__reset');
      const to = target + '/sink?case=' + id + (options.targetQuery ? '&fixture-token=fixture-only' : '');
      const url =
        source +
        '/redirect?case=' +
        id +
        '&status=' +
        (options.status || 307) +
        '&to=' +
        encodeURIComponent(to) +
        (options.noCors ? '&cors=no' : '');
      const { status, noCors, targetQuery, ...init } = options;
      let observed;
      try {
        let response;
        if (client === 'ky-guard') {
          response = await ky(url, {
            ...init,
            retry: 0,
            fetch: async (input, init) => {
              const r = await fetch(new Request(input, { ...init, redirect: 'manual' }));
              if (r.type === 'opaqueredirect') {
                const e = new Error('redirect blocked');
                e.code = 'API_REDIRECT_BLOCKED';
                throw e;
              }
              return r;
            }
          });
        } else if (client === 'ky') response = await ky(url, { ...init, retry: 0 });
        else response = await fetch(url, init);
        observed = {
          type: response.type,
          status: response.status,
          redirected: response.redirected,
          locationVisible: response.headers.has('location')
        };
        if (response.body) await response.body.cancel();
      } catch (e) {
        observed = { name: e.name, code: e.code ?? null, status: e.response?.status ?? null };
      }
      const logs = await (await fetch(a + '/__logs')).json();
      rows.push({ id, observed, hops: logs.filter(l => l.caseId === id) });
    }
    for (const status of [301, 302, 303, 307, 308]) {
      for (const [label, target] of [
        ['same', a],
        ['cross', b]
      ]) {
        await test('manual-' + label + '-' + status, a, target, {
          status,
          redirect: 'manual',
          method: 'POST',
          headers,
          body,
          credentials: 'include'
        });
      }
    }
    await test('follow-cross-307', a, b, { redirect: 'follow', method: 'POST', headers, body, credentials: 'include' });
    await test('error-cross-307', a, b, { redirect: 'error', method: 'POST', headers, body });
    await test('manual-cross-initial-cors', b, c, { redirect: 'manual', headers, credentials: 'include' });
    await test('manual-cross-initial-no-cors', b, c, {
      redirect: 'manual',
      headers,
      credentials: 'include',
      noCors: true
    });
    await test('manual-cross-simple-no-cors', b, c, { redirect: 'manual', credentials: 'include', noCors: true });
    await test('manual-sse-get', a, b, { redirect: 'manual', headers: { ...headers, Accept: 'text/event-stream' } });
    await test('manual-anonymous-post', a, b, {
      redirect: 'manual',
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json' }
    });
    await test('manual-query-target', a, b, { redirect: 'manual', targetQuery: true });
    await test('ky-unguarded-manual', a, b, { redirect: 'manual', method: 'POST', headers, body }, 'ky');
    await test('ky-guarded-manual', a, b, { redirect: 'manual', method: 'POST', headers, body }, 'ky-guard');
    await test('ky-guard-override-follow', a, b, { redirect: 'follow', method: 'POST', headers, body }, 'ky-guard');
    await fetch(a + '/__reset');
    const r = await ky(a + '/sink?case=normal-200', { redirect: 'manual', retry: 0 });
    rows.push({
      id: 'normal-200',
      observed: { status: r.status, data: await r.json() },
      hops: await (await fetch(a + '/__logs')).json()
    });
    document.cookie = 'fixture-cookie=; Max-Age=0; Path=/';
    return rows;
  });
  return { browser: await page.context().browser().version(), results };
}
