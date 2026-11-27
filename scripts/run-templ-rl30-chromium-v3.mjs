import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { selectMatrixCandidate } from './resource-matrix-candidate-v3.mjs';
import { runNativeRl30 } from './templ-rl30-native-v3.mjs';

const [family, expectedVersion, executable, build, candidateVersion = 'alpha.11'] = process.argv.slice(2);
assert.ok(['edge', 'chrome'].includes(family));
assert.match(expectedVersion, /^\d+\.\d+\.\d+\.\d+$/u);
if (build) assert.match(build, /^[a-z0-9-]+$/u);
const binary = await realpath(executable);
const version =
  process.platform === 'win32'
    ? execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '(Get-Item -LiteralPath $env:NDS_BROWSER_EXE).VersionInfo.ProductVersion'
        ],
        { env: { ...process.env, NDS_BROWSER_EXE: binary }, encoding: 'utf8' }
      ).trim()
    : execFileSync(binary, ['--version'], { encoding: 'utf8' }).trim();
assert.equal(version.match(/\b\d+\.\d+\.\d+\.\d+\b/u)?.[0], expectedVersion);
const major = expectedVersion.split('.')[0];
await runNativeRl30({
  id: family + '-' + expectedVersion,
  metadata: {
    family,
    appVersion: expectedVersion,
    versionOutput: version,
    platform: process.platform,
    arch: process.arch
  },
  source: build ? '.workbuddy/dev16-' + candidateVersion.replace('.', '') + '-rl30-' + build : undefined,
  candidate: selectMatrixCandidate(candidateVersion),
  userAgent: new RegExp(family === 'edge' ? 'Edg/' + major + '\\.' : '^(?!.*Edg/).*Chrome/' + major + '\\.', 'u'),
  async open(url, dir) {
    const profile = path.resolve(dir, 'browser-profile');
    await mkdir(profile);
    const child = spawn(
      binary,
      [
        '--headless=new',
        '--no-first-run',
        '--disable-default-apps',
        '--disable-background-networking',
        '--user-data-dir=' + profile,
        url
      ],
      { stdio: ['ignore', 'ignore', 'inherit'] }
    );
    const closed = once(child, 'close');
    await once(child, 'spawn');
    return async () => {
      child.kill('SIGTERM');
      await closed;
    };
  }
});
