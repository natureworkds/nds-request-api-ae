import assert from 'node:assert/strict';
import { readFile, access, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const aeRoot = path.resolve(import.meta.dirname, '..');
export function option(name, argv = process.argv.slice(2)) {
  const at = argv.indexOf('--' + name);
  if (at < 0) return undefined;
  assert.ok(argv[at + 1] && !argv[at + 1].startsWith('--'), 'Missing --' + name + ' value');
  return argv[at + 1];
}
export function pnpmRun(args, options = {}) {
  const entry = process.env.npm_execpath;
  assert.ok(entry?.endsWith('pnpm.cjs'), 'Use the documented pnpm run entry (no shell or pnpm.cmd)');
  return spawnSync(process.execPath, [entry, ...args], { ...options, shell: false, windowsHide: true });
}
export async function loadRuoyiConfig(file = option('config') ?? process.env.NDS_RUOYI_CONFIG) {
  assert.ok(file, 'Pass --config <private validation.local.json>');
  const full = path.resolve(file),
    parent = path.dirname(full);
  const raw = JSON.parse((await readFile(full, 'utf8')).replace(/^\uFEFF/u, ''));
  assert.equal(raw.version, 1);
  const candidate = raw.candidate ?? {
    version: '3.0.0-alpha.12',
    sha256: 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590'
  };
  assert.match(candidate.version, /^3\.0\.0-alpha\.\d+$/u);
  assert.match(candidate.sha256, /^[a-f0-9]{64}$/u);
  assert.ok(['spawn', 'external'].includes(raw.backendMode));
  const endpoint = new URL(raw.baseURL);
  assert.ok(!endpoint.search && !endpoint.hash, 'baseURL cannot contain query or fragment');
  if (raw.backendMode === 'spawn') assert.ok(endpoint.port, 'spawn mode requires an explicit port');
  assert.ok(
    endpoint.protocol === 'http:' &&
      endpoint.hostname === '127.0.0.1' &&
      !endpoint.username &&
      !endpoint.password &&
      endpoint.pathname === '/'
  );
  const resolve = value => path.resolve(parent, value);
  const output = path.resolve(aeRoot, option('output') ?? raw.output);
  assert.ok(output.startsWith(path.join(aeRoot, '.workbuddy') + path.sep), 'Output must be inside AE/.workbuddy');
  const cfg = {
    ...raw,
    candidate,
    baseURL: endpoint.origin,
    output,
    configFile: full,
    jar: resolve(raw.jar),
    springConfig: resolve(raw.springConfig),
    clientEnv: resolve(raw.clientEnv),
    templ: resolve(raw.templ)
  };
  cfg.installedHost = raw.installedHost ? resolve(raw.installedHost) : cfg.templ;
  cfg.java =
    raw.java ||
    (process.env.JAVA_HOME
      ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
      : 'java');
  const candidates = raw.browser
    ? [resolve(raw.browser)]
    : process.platform === 'win32'
      ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
          .filter(Boolean)
          .map(p => path.join(p, 'Google/Chrome/Application/chrome.exe'))
      : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      cfg.browser = candidate;
      break;
    } catch {}
  }
  assert.ok(cfg.browser, 'Configure a real Chrome/Edge executable in browser');
  for (const required of [cfg.jar, cfg.springConfig, cfg.clientEnv]) await access(required);
  assert.ok(cfg.login?.username && cfg.login?.password && cfg.login?.tenantId, 'Private login config is required');
  return cfg;
}
export async function freshRun(cfg, name) {
  await mkdir(cfg.output, { recursive: true });
  const base = path.join(cfg.output, name);
  await mkdir(base); // Preserve existing evidence; no rm/reuse of an earlier run.
  return base;
}
