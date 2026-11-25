import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runNativeRl30 } from './templ-rl30-native-v3.mjs';

const safari = '/Applications/Safari.app';
const appVersion = execFileSync(
  '/usr/libexec/PlistBuddy',
  ['-c', 'Print :CFBundleShortVersionString', safari + '/Contents/Info.plist'],
  { encoding: 'utf8' }
).trim();
assert.equal(appVersion, '27.2');
await runNativeRl30({
  id: 'safari',
  metadata: { appVersion, driver: execFileSync('/usr/bin/safaridriver', ['--version'], { encoding: 'utf8' }).trim() },
  userAgent: /Version\/.+Safari\//u,
  open(url) {
    execFileSync('/usr/bin/open', ['-a', safari, url]);
  }
});
