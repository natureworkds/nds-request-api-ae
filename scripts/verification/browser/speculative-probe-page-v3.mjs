export async function runSpeculativeProbe(consumeAfterMs = null) {
  const report = { userAgent: navigator.userAgent, seeds: [], consumeAfterMs };
  const load = () =>
    new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      const timer = setTimeout(() => {
        frame.remove();
        reject(new Error('Probe frame timeout'));
      }, 8000);
      frame.onload = () => {
        clearTimeout(timer);
        resolve(frame);
      };
      frame.src = '/frame.html';
      document.body.append(frame);
    });
  for (let i = 0; i < 4; i++) {
    const frame = await load();
    try {
      report.seeds.push(frame.contentWindow.loaded || null);
      await new Promise(resolve => setTimeout(resolve, 6000));
    } finally {
      frame.remove();
    }
  }
  await fetch('/control/b', { method: 'POST' });
  const b = await load();
  try {
    report.b = b.contentWindow.loaded || null;
    report.stateAtB = await (await fetch('/control/state')).json();
  } finally {
    b.remove();
  }
  if (report.stateAtB.foreignRequests > 0) {
    if (consumeAfterMs !== null) {
      const deadline = performance.now() + 8000;
      let state;
      do {
        state = await (await fetch('/control/state')).json();
        if (state.completedErrors === 1) break;
        if (performance.now() > deadline) throw new Error('404 body did not complete within calibration budget');
        await new Promise(resolve => setTimeout(resolve, 25));
      } while (true);
      report.beforeDelay = state;
      await new Promise(resolve => setTimeout(resolve, consumeAfterMs));
    }
    await fetch('/control/a', { method: 'POST' });
    const a = await load();
    try {
      report.after = a.contentWindow.loaded || null;
      report.resources = a.contentWindow.performance.getEntriesByType('resource').map(row => ({
        path: new URL(row.name).pathname,
        requestIds: Array.from(row.serverTiming || [])
          .filter(x => x.name === 'nds')
          .map(x => x.description)
      }));
      report.afterConsume = await (await fetch('/control/state')).json();
    } finally {
      a.remove();
    }
  } else report.skipReason = 'No cross-stage request; no positive baseline for a cached-error consumer test';
  report.completed = true;
  await fetch('/native-result', { method: 'POST', body: JSON.stringify(report) });
}
