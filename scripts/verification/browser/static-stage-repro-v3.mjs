// No SDK or framework: calibrate a known old document -> entry -> dependency chain.
export async function runStaticStageRepro(preloadDependency = false) {
  const oldTag = 'old-' + crypto.randomUUID(),
    currentTag = 'current-' + crypto.randomUUID();
  async function createFrame(tag) {
    const frame = document.createElement('iframe');
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Frame did not load')), 5000);
      frame.onload = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    frame.src = '/rl30-naive.html?nds-acceptance=' + tag;
    document.body.append(frame);
    await ready;
    return frame;
  }
  const frames = [];
  try {
    const old = await createFrame(oldTag);
    frames.push(old);
    await fetch('/stage/antd', { method: 'POST' });
    let preload;
    if (preloadDependency)
      preload = await new Promise(resolve => {
        const link = old.contentDocument.createElement('link');
        const timer = setTimeout(() => resolve('timeout'), 5000);
        link.rel = 'modulepreload';
        link.href = '/assets/chain-dep.js';
        link.onload = () => {
          clearTimeout(timer);
          resolve('fulfilled');
        };
        link.onerror = () => {
          clearTimeout(timer);
          resolve('rejected');
        };
        old.contentDocument.head.append(link);
      });

    const initial = await new Promise(resolve => {
      const script = old.contentDocument.createElement('script');
      const timer = setTimeout(() => resolve('timeout'), 5000);
      script.type = 'module';
      script.src = '/assets/chain-entry.js';
      script.onload = () => {
        clearTimeout(timer);
        resolve('fulfilled');
      };
      script.onerror = () => {
        clearTimeout(timer);
        resolve('rejected');
      };
      old.contentDocument.body.append(script);
    });
    await fetch('/stage/naive', { method: 'POST' });
    const current = await createFrame(currentTag);
    frames.push(current);
    let timer;
    try {
      const recovery = await Promise.race([
        current.contentWindow
          .Function('return import("/assets/chain-entry.js")')()
          .then(
            () => ({ status: 'fulfilled', value: current.contentWindow.stageValue }),
            error => ({ status: 'rejected', error: String(error) })
          ),
        new Promise(resolve => {
          timer = setTimeout(() => resolve({ status: 'pending' }), 3000);
        })
      ]);
      return { oldTag, currentTag, preload, initial, recovery };
    } finally {
      clearTimeout(timer);
    }
  } finally {
    for (const frame of frames) frame.remove();
  }
}
