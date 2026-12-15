import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditClientTarball } from '../../distribution/audit.mjs';

/** Read completed owned-host evidence; never install, remove, reset a session or run a browser. */
export async function candidateLifecycle(root, { version, sha256, pointer, previousSession }) {
  const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
  const digest = async f =>
    createHash('sha256')
      .update(await readFile(f))
      .digest('hex');
  const location = await json(pointer),
    result = await json(location.result);
  assert.ok(result.completed && result.stopped);
  assert.equal(result.session.phase, 'finished');
  assert.equal(result.candidate.version, version);
  assert.equal(result.candidate.sha256, sha256);
  const artifact = await auditClientTarball(result.candidate.file, ['src/uninstall.js', 'src/index.js']);
  assert.equal(artifact.sha256, sha256);
  assert.deepEqual(result.candidate.hashes, artifact.hashes);
  assert.equal(result.observations.length, 2);
  assert.equal(result.finish.code, 0);
  for (const o of result.observations) {
    assert.notEqual(o.initial, o.v2);
    assert.notEqual(o.v2, o.v3);
    assert.equal(o.manual, o.manualTouchInstance);
    for (const f of [
      'oldDestroyed',
      'pagePreserved',
      'slowReplaced',
      'lateStayedV3',
      'destroyNoRequest',
      'isolatedSurvived'
    ])
      assert.equal(o[f], true);
    assert.ok(o.configurationLoads.some(url => url.includes('nds-request.config.' + o.kind + '?t=')));
  }
  const expected = [
    '/v1/read',
    '/isolated/read',
    '/v2/read',
    '/v3/read',
    '/v3/read',
    '/isolated/read',
    '/manual/read',
    '/manual/read'
  ];
  assert.deepEqual(
    result.requests.map(x => x.path),
    [...expected, ...expected]
  );
  assert.ok(result.requests.every(x => x.method === 'GET'));
  for (const host of result.session.hosts) {
    for (const flag of [
      'firstPrepare',
      'missingStageCheck',
      'invokePreserves',
      'generatedTypesAndBuild',
      'uninvokePreserves',
      'removePreserves',
      'postRemoveBuild'
    ])
      assert.equal(host.checks[flag], true);
    assert.equal(await digest(path.join(host.root, 'vendor/request.tgz')), sha256);
    const pkg = await json(path.join(host.root, 'package.json'));
    for (const section of ['dependencies', 'devDependencies'])
      assert.equal(pkg[section]?.['quasar-app-extension-nds-request-api'], undefined);
    await assert.rejects(
      access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json')),
      { code: 'ENOENT' }
    );
    for (const name of ['quasar', 'vue', '@quasar/app-vite'])
      await access(path.join(host.root, 'node_modules', name, 'package.json'));
    for (const [f, d] of Object.entries(host.protectedHashes)) assert.equal(await digest(path.join(host.root, f)), d);
  }
  for (const host of result.hosts) assert.deepEqual(host.criticalHashes, artifact.hashes);
  const previous = await json(previousSession);
  assert.notEqual(previous.directory, result.session.directory);
  for (const host of previous.hosts) {
    if (previous.phase === 'finished') {
      // An earlier completed uninstall has no SDK to audit; preserve its recorded host files.
      assert.ok(Object.keys(host.protectedHashes).length > 0);
      for (const [file, expected] of Object.entries(host.protectedHashes))
        assert.equal(await digest(path.join(host.root, file)), expected);
    } else {
      assert.equal(previous.version, version);
      await access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json'));
      for (const [f, d] of Object.entries(artifact.hashes)) assert.equal(await digest(path.join(host.installed, f)), d);
    }
  }
  return { result, location, artifact, previousSessionPreserved: true };
}
