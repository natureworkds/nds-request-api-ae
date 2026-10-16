import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const git = args => {
  const result = spawnSync('git', args, { encoding: 'utf8', shell: false });
  if (result.error || result.status !== 0) throw new Error('Git release check failed: ' + args.join(' '));
  return result.stdout.trim();
};
const pkg = JSON.parse(await readFile('ae/package.json', 'utf8'));
const root = JSON.parse(await readFile('package.json', 'utf8'));
assert.equal(root.version, pkg.version);
const version = (await readFile('ae/dist/client/version.js', 'utf8')).match(
  /runtimeVersion\s*=\s*(['"])([^'"]+)\1/
)?.[2];
assert.equal(version, pkg.version);
assert.equal(pkg.peerDependencies['@quasar/app-vite'], '^3.10.2');
for (const entries of [pkg.dependencies, pkg.peerDependencies])
  for (const value of Object.values(entries ?? {}))
    assert(!/^(file:|link:|workspace:)/.test(value), 'Published dependency must use registry semver');
if (process.argv.includes('--worktree')) {
  console.log('Package metadata preflight passed; Git/tag/publishing checks deliberately pending.');
} else {
  const tag = process.env.NDS_RELEASE_TAG;
  assert.equal(tag, 'v' + pkg.version, 'Release must use the reviewed version tag');
  assert.equal(git(['status', '--porcelain']), '', 'Release checkout must be clean');
  assert.equal(git(['rev-parse', tag + '^{commit}']), git(['rev-parse', 'HEAD']));
  git(['merge-base', '--is-ancestor', 'HEAD', 'refs/remotes/origin/main']);
  console.log('Release tag, main ancestry, clean tree and package/runtime versions passed; no publish performed.');
}
