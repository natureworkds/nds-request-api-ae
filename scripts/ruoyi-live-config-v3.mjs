import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { constants, createReadStream } from 'node:fs';
import { readFile, access, mkdir, stat } from 'node:fs/promises';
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
    version: raw.version,
    backendMode: raw.backendMode,
    date: raw.date,
    login: raw.login,
    baseURL: endpoint.origin,
    output,
    configFile: full,
    clientEnv: resolve(raw.clientEnv),
    templ: resolve(raw.templ)
  };
  cfg.installedHost = raw.installedHost ? resolve(raw.installedHost) : cfg.templ;
  if (cfg.backendMode === 'spawn') {
    assert.ok(raw.jar && raw.springConfig, 'spawn mode requires jar and springConfig');
    cfg.jar = resolve(raw.jar);
    cfg.springConfig = resolve(raw.springConfig);
    await access(cfg.jar, constants.R_OK);
    await access(cfg.springConfig, constants.R_OK);
    cfg.java =
      raw.java ||
      (process.env.JAVA_HOME
        ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
        : 'java');
  }
  const candidates = raw.browser
    ? [resolve(raw.browser)]
    : process.platform === 'win32'
      ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
          .filter(Boolean)
          .map(p => path.join(p, 'Google/Chrome/Application/chrome.exe'))
      : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const candidate of candidates) {
    try {
      if (!(await stat(candidate)).isFile()) continue;
      await access(candidate, constants.X_OK);
      cfg.browser = candidate;
      break;
    } catch {}
  }
  assert.ok(cfg.browser, 'Configure a real Chrome/Edge executable in browser');
  await access(cfg.clientEnv, constants.R_OK);
  assert.ok(cfg.login?.username && cfg.login?.password && cfg.login?.tenantId, 'Private login config is required');
  return cfg;
}
// Only the JAR passed to an owned JVM can be identified from the client machine.
export async function readLaunchJarSha256(cfg) {
  if (cfg.backendMode === 'external') return null;
  assert.equal(cfg.backendMode, 'spawn');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(cfg.jar)) hash.update(chunk);
  return hash.digest('hex');
}
export async function freshRun(cfg, name) {
  await mkdir(cfg.output, { recursive: true });
  const base = path.join(cfg.output, name);
  await mkdir(base); // Preserve existing evidence; no rm/reuse of an earlier run.
  return base;
}
