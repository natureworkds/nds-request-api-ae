export function minimalModuleFiles() {
  const files = new Map();
  const html = name =>
    `<link rel="modulepreload" href="/assets/${name}-dep.js"><script type="module" src="/assets/${name}-entry.js"></script>`;
  const marker = 'window.reproExecutions=(window.reproExecutions||0)+1;';
  for (const name of ['acyclic', 'cycle', 'backref', 'repair']) files.set('/' + name + '.html', html(name));
  files.set(
    '/assets/acyclic-entry.js',
    `import {value} from './acyclic-dep.js';${marker}window.reproValue=value;window.reproReady=true;`
  );
  files.set('/assets/acyclic-dep.js', 'export const value=2;');
  files.set(
    '/assets/cycle-entry.js',
    `import {read} from './cycle-dep.js';export function base(){return 11;}${marker}window.reproValue=read();window.reproReady=true;`
  );
  files.set('/assets/cycle-dep.js', "import {base} from './cycle-entry.js';export function read(){return base()+1;}");
  files.set(
    '/assets/backref-entry.js',
    `export function base(){return 20;}${marker}import('./backref-dep.js').then(({boot})=>{window.reproValue=boot();window.reproReady=true;});`
  );
  files.set(
    '/assets/backref-dep.js',
    "import {base} from './backref-entry.js';export function boot(){return base()+1;}"
  );
  files.set(
    '/assets/repair-entry.js',
    `import {value} from './repair-dep.js';${marker}window.reproValue=value;window.reproReady=true;`
  );
  files.set('/assets/repair-dep.js', 'export const value=42;');
  return files;
}

export async function runMinimalModuleCases(observe) {
  const cases = {};
  async function frameFor(name) {
    const frame = document.createElement('iframe');
    frame.src = '/' + name + '.html';
    document.body.append(frame);
    for (let i = 0; i < 100; i++) {
      if (
        frame.contentWindow.location.pathname === '/' + name + '.html' &&
        frame.contentDocument.readyState === 'complete'
      )
        return frame;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    frame.remove();
    throw new Error(name + ' document did not load');
  }
  const snapshot = frame => ({
    ready: frame.contentWindow.reproReady === true,
    value: frame.contentWindow.reproValue,
    executions: frame.contentWindow.reproExecutions ?? 0
  });
  for (const name of ['acyclic', 'cycle', 'backref']) {
    const frame = await frameFor(name);
    try {
      for (let i = 0; i < 100 && !frame.contentWindow.reproReady; i++)
        await new Promise(resolve => setTimeout(resolve, 50));
      cases[name] = { ...(await observe(frame)), ...snapshot(frame) };
    } finally {
      frame.remove();
    }
  }
  const broken = await frameFor('repair');
  try {
    cases.repair = { initial: await observe(broken, ['/assets/repair-dep.js']) };
    await (await fetch('/repair', { method: 'POST' })).json();
    cases.repair.sameRealmAfterRepair = { ...(await observe(broken, ['/assets/repair-dep.js'])), ...snapshot(broken) };
  } finally {
    broken.remove();
  }
  const fresh = await frameFor('repair');
  try {
    cases.repair.freshRealmAfterRepair = { ...(await observe(fresh, ['/assets/repair-dep.js'])), ...snapshot(fresh) };
  } finally {
    fresh.remove();
  }
  return cases;
}
