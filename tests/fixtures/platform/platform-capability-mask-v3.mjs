// Each call runs before the installed SDK is imported in a fresh iframe.
export async function runMaskedCase(spec) {
  const saved = [];
  const fetch0 = window.fetch.bind(window),
    ws0 = window.WebSocket;
  window.capMetrics = { credentials: 0, fetches: 0, sockets: 0 };
  window.capEmit = () =>
    fetch0('http://127.0.0.1:9561/control/emit?mode=marker&scenario=capability').then(r => r.json());
  function change(object, key, value) {
    saved.push([object, key, Object.getOwnPropertyDescriptor(object, key)]);
    Object.defineProperty(object, key, { configurable: true, writable: true, value });
  }
  try {
    change(window, 'fetch', (...args) => {
      window.capMetrics.fetches++;
      return fetch0(...args);
    });
    change(
      window,
      'WebSocket',
      new Proxy(ws0, {
        construct(t, args) {
          window.capMetrics.sockets++;
          return Reflect.construct(t, args, t);
        }
      })
    );
    if (spec.mask) {
      const parts = spec.mask.split('.');
      let object = window;
      for (const part of parts.slice(0, -1)) object = object[part];
      change(object, parts.at(-1), undefined);
    }
    return await (await import('/probe.js')).runCase(spec.mode);
  } catch (error) {
    return {
      ok: false,
      phase: 'import',
      healthyHttp: false,
      metrics: { ...window.capMetrics },
      error: { api: false, name: error.name, message: error.message }
    };
  } finally {
    for (const [object, key, descriptor] of saved.reverse()) {
      if (descriptor) Object.defineProperty(object, key, descriptor);
      else delete object[key];
    }
  }
}
