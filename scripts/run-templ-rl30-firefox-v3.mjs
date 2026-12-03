import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { once } from 'node:events';
import path from 'node:path';
import { selectMatrixCandidate } from './resource-matrix-candidate-v3.mjs';
import { runNativeRl30 } from './templ-rl30-native-v3.mjs';

const [bundle, expectedVersion, transport = 'initial-byte', build, candidateVersion = 'alpha.11'] =
  process.argv.slice(2);
assert.ok(['headers-only', 'initial-byte'].includes(transport));
assert.match(expectedVersion, /^\d+\.\d+(\.\d+)?$/u);
if (build) assert.match(build, /^[a-z0-9-]+$/u);
const windows = process.platform === 'win32';
const ini = await readFile(
  path.join(bundle, windows ? 'application.ini' : 'Contents/Resources/application.ini'),
  'utf8'
);
const appVersion = /^Version=(.+)$/mu.exec(ini)?.[1].trim();
const buildId = /^BuildID=(\d+)$/mu.exec(ini)?.[1];
assert.equal(appVersion, expectedVersion);
assert.ok(buildId);
await runNativeRl30({
  id: 'firefox-' + appVersion,
  source: build ? '.workbuddy/dev16-' + candidateVersion.replace('.', '') + '-rl30-' + build : undefined,
  candidate: selectMatrixCandidate(candidateVersion),
  metadata: { appVersion, buildId, transport, platform: process.platform },
  profile: { initialSseByte: transport === 'initial-byte' },
  userAgent: new RegExp(' Firefox/' + appVersion.split('.')[0] + '\\.0$', 'u'),
  async open(url, dir) {
    const profile = path.resolve(dir, 'profile');
    await mkdir(profile);
    const browser = spawn(
      path.resolve(bundle, windows ? 'firefox.exe' : 'Contents/MacOS/firefox'),
      ['-no-remote', '-headless', '-profile', profile, url],
      { stdio: ['ignore', 'ignore', 'inherit'] }
    );
    const closed = once(browser, 'close');
    return async () => {
      if (windows && browser.exitCode === null)
        execFileSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      else browser.kill('SIGTERM');
      await closed;
    };
  }
});
