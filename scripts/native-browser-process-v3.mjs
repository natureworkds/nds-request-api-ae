import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { access, readFile, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

export async function chromiumExecutable(explicit, platform = process.platform, env = process.env) {
  const candidates =
    explicit || env.NDS_BROWSER_EXE
      ? [explicit || env.NDS_BROWSER_EXE]
      : platform === 'win32'
        ? [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA]
            .filter(Boolean)
            .flatMap(root => [
              path.win32.join(root, 'Google/Chrome/Application/chrome.exe'),
              path.win32.join(root, 'Microsoft/Edge/Application/msedge.exe')
            ])
        : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const candidate of candidates) {
    try {
      assert.ok((await stat(candidate)).isFile());
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {}
  }
  throw new Error(
    'Configured browser executable could not start; set a real Chrome/Edge path with NDS_BROWSER_EXE or the browser argument'
  );
}

export function firefoxPaths(location, platform = process.platform) {
  const paths = platform === 'win32' ? path.win32 : path;
  const directory = platform === 'win32' && /\.exe$/iu.test(location) ? paths.dirname(location) : location;
  return {
    executable: paths.join(directory, platform === 'win32' ? 'firefox.exe' : 'Contents/MacOS/firefox'),
    ini: paths.join(directory, platform === 'win32' ? 'application.ini' : 'Contents/Resources/application.ini')
  };
}

export async function firefoxInstallation(location) {
  const files = firefoxPaths(location);
  const ini = (await readFile(files.ini, 'utf8')).replace(/^\uFEFF/u, '');
  const version = /^Version=(.+)$/mu.exec(ini)?.[1].trim();
  const buildId = /^BuildID=(.+)$/mu.exec(ini)?.[1].trim();
  assert.ok(version && buildId, 'Firefox application.ini must declare Version and BuildID');
  await access(files.executable, constants.X_OK);
  return { ...files, version, buildId };
}

export async function stopOwnedBrowser(child, closed) {
  if (child.pid && child.exitCode === null && child.signalCode === null) {
    if (process.platform === 'win32') {
      const result = spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 10000
      });
      if (result.status !== 0) {
        child.kill('SIGKILL');
        await closed;
        throw new Error('Could not verify shutdown of the owned browser process tree');
      }
    } else child.kill('SIGTERM');
  }
  await closed;
}

export async function startOwnedBrowser(executable, args, options = {}) {
  const child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, ...options });
  const closed = new Promise(resolve => child.once('close', resolve));
  await once(child, 'spawn');
  return { child, closed, stop: () => stopOwnedBrowser(child, closed) };
}

export async function stopAcceptanceServer(child, closed, message) {
  if (child.connected) child.send(message);
  else if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  let timer;
  try {
    await Promise.race([
      closed,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Acceptance server cleanup timed out')), 30000);
      })
    ]);
  } catch (error) {
    await stopOwnedBrowser(child, closed);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
