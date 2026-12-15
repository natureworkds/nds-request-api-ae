// Native Fetch controls run against the same held-response endpoint as the SDK.
export async function run() {
  const results = [];
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const state = () => fetch('/counts').then(r => r.json());
  for (let round = 0; round < 3; round++) {
    for (const composed of [false, true]) {
      for (const depth of [0, 2]) {
        const controller = new AbortController(),
          extra = new AbortController();
        const signal = composed ? AbortSignal.any([controller.signal, extra.signal]) : controller.signal;
        const batch = 'native-' + round + '-' + composed + '-' + depth;
        let request = new Request('/api/parent/hold?batch=' + batch, { signal });
        for (let i = 0; i < depth; i++) request = new Request(request);
        let outcome;
        const pending = fetch(request).then(
          () => {
            outcome = 'fulfilled';
          },
          e => {
            outcome = e.name;
          }
        );
        for (let i = 0; i < 200 && !(await state()).active.includes(batch); i++) await sleep(10);
        const sent = (await state()).active.includes(batch);
        controller.abort();
        for (let i = 0; i < 50 && (await state()).active.includes(batch); i++) await sleep(10);
        const active = (await state()).active.includes(batch);
        const result = {
          round,
          composed,
          depth,
          sent,
          sourceAborted: controller.signal.aborted,
          combinedAborted: signal.aborted,
          requestAborted: request.signal.aborted,
          outcome: outcome ?? 'pending',
          active
        };
        results.push(result);
        if (active) await fetch('/finish-hold?batch=' + batch, { method: 'POST' });
        await Promise.race([pending, sleep(200)]);
      }
    }
  }
  const transientSignals = [];
  for (let round = 0; round < 4; round++) {
    for (const composed of [false, true]) {
      const controller = new AbortController();
      const batch = 'transient-' + round + '-' + composed;
      const request = (() => {
        const signal = composed
          ? AbortSignal.any([controller.signal, new AbortController().signal])
          : controller.signal;
        return new Request(new Request(new Request('/api/parent/hold?batch=' + batch, { signal })));
      })();
      let outcome;
      const pending = fetch(request).then(
        () => {
          outcome = 'fulfilled';
        },
        error => {
          outcome = error.name;
        }
      );
      for (let i = 0; i < 200 && !(await state()).active.includes(batch); i++) await sleep(10);
      // Allocation pressure exercises dropped intermediate Request/signal objects without forcing GC.
      for (let i = 0; i < 8; i++) {
        const values = Array.from({ length: 80000 }, (_, index) => ({ index, text: String(index) }));
        if (values.length !== 80000) throw new Error('pressure setup');
        await sleep(0);
      }
      controller.abort();
      for (let i = 0; i < 50 && (await state()).active.includes(batch); i++) await sleep(10);
      const active = (await state()).active.includes(batch);
      transientSignals.push({
        round,
        composed,
        sourceAborted: controller.signal.aborted,
        requestAborted: request.signal.aborted,
        active,
        outcome: outcome ?? 'pending'
      });
      if (active) await fetch('/finish-hold?batch=' + batch, { method: 'POST' });
      await Promise.race([pending, sleep(200)]);
    }
  }
  const { exercise } = await import('/http-dom.js');
  const sdkCases = [];
  for (const parentCaller of [true, false]) {
    for (const withChildSignal of [false, true]) {
      try {
        sdkCases.push({ parentCaller, withChildSignal, result: await exercise(withChildSignal, parentCaller) });
      } catch (error) {
        sdkCases.push({
          parentCaller,
          withChildSignal,
          failure: String(error),
          diagnostics: structuredClone(window.httpDomDiagnostics)
        });
        for (const batch of (await state()).active) await fetch('/finish-hold?batch=' + batch, { method: 'POST' });
        for (let i = 0; i < 200 && (await state()).active.length; i++) await sleep(10);
      }
    }
  }
  return { results, transientSignals, sdkCases };
}
