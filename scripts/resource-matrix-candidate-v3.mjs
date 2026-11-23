import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';

export const candidate = Object.freeze({
  version: '3.0.0-alpha.10',
  sha256: '0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40',
  tarball: 'vendor/request.tgz',
  auditAllClientModules: true
});
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export async function auditMatrixHost(owner) {
  const host = await realpath(owner);
  const archive = await auditClientTarball(path.join(host, candidate.tarball));
  assert.equal(archive.sha256, candidate.sha256);
  assert.equal(archive.version, candidate.version);
  const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(installed.startsWith(host + path.sep));
  for (const [file, digest] of Object.entries(archive.hashes))
    assert.equal(hash(await readFile(path.join(installed, file))), digest);
  return { archive, installed };
}
