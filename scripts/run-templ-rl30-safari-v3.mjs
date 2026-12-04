import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { selectMatrixCandidate } from './resource-matrix-candidate-v3.mjs';
import { runNativeRl30 } from './templ-rl30-native-v3.mjs';

const [build, candidateVersion = 'alpha.11', diagnostics] = process.argv.slice(2);
if (build) assert.match(build, /^[a-z0-9-]+$/u);
assert.ok(diagnostics === undefined || diagnostics === '--diagnostics');
const safari = '/Applications/Safari.app';
const appVersion = execFileSync(
  '/usr/libexec/PlistBuddy',
  ['-c', 'Print :CFBundleShortVersionString', safari + '/Contents/Info.plist'],
  { encoding: 'utf8' }
).trim();
assert.equal(appVersion, '27.2');
await runNativeRl30({
  id: 'safari',
  diagnostics: diagnostics === '--diagnostics',
  source: build ? '.workbuddy/dev16-' + candidateVersion.replace('.', '') + '-rl30-' + build : undefined,
  candidate: selectMatrixCandidate(candidateVersion),
  metadata: { appVersion, driver: execFileSync('/usr/bin/safaridriver', ['--version'], { encoding: 'utf8' }).trim() },
  userAgent: /Version\/.+Safari\//u,
  open(url) {
    execFileSync('/usr/bin/open', ['-a', safari, url]);
  }
});
