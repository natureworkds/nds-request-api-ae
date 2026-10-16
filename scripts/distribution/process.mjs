import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
export const root = path.resolve(import.meta.dirname, '../..');
export const pnpm = process.env.npm_execpath;
if (!pnpm?.endsWith('pnpm.cjs')) throw new Error('Run this verification with pnpm run');
export function run(file, args, cwd = root, capture = false) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd,
    env: process.env,
    shell: false,
    windowsHide: true,
    encoding: 'utf8',
    stdio: capture ? 'pipe' : 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error('Command failed: ' + file + ' ' + args.join(' ') + '\n' + (result.stderr ?? ''));
  return result.stdout?.trim();
}
export function pm(args, cwd = root) {
  return run(pnpm, args, cwd);
}
export function cli(host, args) {
  return run(path.join(host, 'node_modules/@quasar/app-vite/bin/quasar.js'), args, host);
}
export function start(host, log) {
  const child = spawn(process.execPath, [path.join(host, 'node_modules/@quasar/app-vite/bin/quasar.js'), 'dev'], {
    cwd: host,
    env: process.env,
    shell: false,
    windowsHide: true,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  child.on('error', error => log.write(String(error)));
  return child;
}
export async function stop(child) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') {
    const result = spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
      windowsHide: true,
      encoding: 'utf8'
    });
    if (result.status !== 0 && child.exitCode === null) throw new Error('Cannot stop the owned dev PID ' + child.pid);
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
  }
  await Promise.race([
    new Promise(resolve => child.once('exit', resolve)),
    new Promise(resolve => setTimeout(resolve, 3000))
  ]);
}
export async function waitReady(url, child) {
  const timeout = Date.now() + 60000;
  while (Date.now() < timeout) {
    if (child.exitCode !== null) throw new Error('Owned dev process exited early');
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error('Dev server did not become ready');
}
