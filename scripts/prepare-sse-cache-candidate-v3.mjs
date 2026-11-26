import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const clean = localGitEnvironment();
if (clean.removedSitesConfigCount) {
  execFileSync(process.execPath, process.argv.slice(1), { env: clean.env, stdio: 'inherit' });
  process.exit(0);
}
const root = process.cwd();
const previous = JSON.parse(await readFile(process.argv[2], 'utf8'));
const oldArchive = await auditClientTarball(previous.artifact.file);
assert.equal(oldArchive.sha256, '55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850');
const artifactIndex = process.argv.indexOf('--artifact');
assert.ok(
  artifactIndex >= 0 && process.argv[artifactIndex + 1],
  'alpha.12 is frozen. Reuse its archive with --artifact.'
);
const artifact = await auditClientTarball(path.resolve(process.argv[artifactIndex + 1]));
assert.equal(artifact.version, '3.0.0-alpha.12');
assert.equal(artifact.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const base = path.join(root, '.workbuddy/sse-cache-alpha12-' + randomUUID());
await mkdir(base, { recursive: true });
console.log(base);
const record = { version: '1.0', date: '2026-11-26', previousSha256: oldArchive.sha256, commands: [] };
try {
  record.artifact = artifact;
  record.changedClientModules = Object.keys(artifact.hashes).filter(
    file => artifact.hashes[file] !== oldArchive.hashes[file]
  );
  await writeFile(path.join(base, 'prepare.json'), JSON.stringify({ ...previous, artifact }, null, 2) + '\n');
  const profile = {
    date: '2026-11-26',
    version: artifact.version,
    sha256: artifact.sha256,
    output: path.relative(root, base),
    separateBundleInstalls: true,
    installFrozenLockfile: false,
    installOffline: true
  };
  const profileFile = path.join(base, 'platform-profile.json');
  await writeFile(profileFile, JSON.stringify(profile, null, 2) + '\n');
  const built = await command(
    root,
    ['test:platform-bundles', '--platform-profile', profileFile, '--build-only'],
    path.join(base, 'logs')
  );
  record.commands.push({ args: ['test:platform-bundles', '--build-only'], code: built.code, log: built.file });
  record.bundleDirectory = path.join(base, 'bundles');
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'candidate.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  JSON.stringify({ version: record.artifact.version, sha256: record.artifact.sha256, bundles: record.bundleDirectory })
);
