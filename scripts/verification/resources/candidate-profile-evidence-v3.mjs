import assert from 'node:assert/strict';
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../distribution/audit.mjs';
export async function verifyPreparedProfile(root, profileFile, { version, sha256, recordFile = 'capture.json' }) {
  assert.ok(['capture.json', 'run.json'].includes(recordFile));
  const hash = b => createHash('sha256').update(b).digest('hex');
  const json = async f => JSON.parse(await readFile(f, 'utf8'));
  const profile = await json(path.resolve(root, profileFile)),
    base = path.resolve(root, profile.output);
  assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
  const prep = await json(path.join(base, 'prepare.json')),
    capture = await json(path.join(base, recordFile));
  assert.equal(prep.node, 'v22.22.2');
  assert.equal(prep.sha256, sha256);
  assert.equal(prep.candidate.version, version);
  assert.ok(capture.completed && prep.logs.every(c => c.exitCode === 0));
  if (recordFile === 'run.json') assert.ok(capture.serviceStopped && capture.browserStopped && !capture.failure);
  else assert.ok(capture.stopped);
  const host = path.dirname(await realpath(path.join(base, 'node_modules')));
  assert.equal(
    await realpath(path.join(base, 'node_modules/quasar-app-extension-nds-request-api')),
    prep.candidate.installed
  );
  const first = await auditTarball(path.join(host, profile.candidate.tarball));
  assert.equal(first.version, version);
  assert.equal(first.sha256, sha256);
  const modules = first.files
    .filter(f => /^package\/dist\/client\/.*\.js$/u.test(f))
    .map(f => f.slice('package/'.length));
  assert.ok(modules.length > 0);
  assert.deepEqual(Object.keys(prep.candidate.criticalHashes).sort(), [...modules].sort());
  const artifact = await auditTarball(first.file, modules);
  assert.deepEqual(artifact.hashes, prep.candidate.criticalHashes);
  for (const [f, digest] of Object.entries(artifact.hashes))
    assert.equal(hash(await readFile(path.join(prep.candidate.installed, f))), digest);
  assert.equal(hash(await readFile(path.join(base, 'spec.json'))), prep.source);
  for (const [id, digest] of Object.entries(prep.generated))
    assert.equal(hash(await readFile(path.join(base, 'src/api', id, id + '.ts'))), digest);
  for (const [f, digest] of Object.entries(prep.fixtures))
    assert.equal(hash(await readFile(path.join(root, 'tests/fixtures/resources/cases', f))), digest);
  return { profile, base, prep, capture, artifact };
}
