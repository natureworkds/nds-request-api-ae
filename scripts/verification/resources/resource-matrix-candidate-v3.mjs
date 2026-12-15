import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../distribution/audit.mjs';

export const candidate = Object.freeze({
  version: '3.0.0-alpha.10',
  sha256: '0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40',
  tarball: 'vendor/request.tgz',
  auditAllClientModules: true
});
export const alpha11 = Object.freeze({
  ...candidate,
  version: '3.0.0-alpha.11',
  sha256: '55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850'
});
export const alpha12 = Object.freeze({
  ...candidate,
  version: '3.0.0-alpha.12',
  sha256: 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590'
});
export const alpha13 = Object.freeze({
  ...candidate,
  version: '3.0.0-alpha.13',
  sha256: '5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea'
});
export const rc1 = Object.freeze({
  ...candidate,
  version: '3.0.0-rc.1',
  sha256: '749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe'
});
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export async function auditMatrixHost(owner, expected = candidate) {
  const host = await realpath(owner);
  const archive = await auditClientTarball(path.join(host, expected.tarball));
  assert.equal(archive.sha256, expected.sha256);
  assert.equal(archive.version, expected.version);
  const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(installed.startsWith(host + path.sep));
  for (const [file, digest] of Object.entries(archive.hashes))
    assert.equal(hash(await readFile(path.join(installed, file))), digest);
  return { archive, installed };
}

export function selectMatrixCandidate(version = 'alpha.11') {
  const candidates = { 'alpha.10': candidate, 'alpha.11': alpha11, 'alpha.12': alpha12, 'alpha.13': alpha13, 'rc.1': rc1 };
  assert.ok(Object.hasOwn(candidates, version), 'Unsupported matrix candidate: ' + version);
  return candidates[version];
}

export function matrixCandidateForDirectory(directory) {
  const match = /^\.workbuddy\/dev16-(alpha(?:10|11|12|13)|rc1)-matrix-[a-z0-9-]+$/u.exec(directory);
  assert.ok(match, 'Invalid matrix output directory');
  return selectMatrixCandidate(match[1].replace(/^(alpha|rc)/u, '$1.'));
}
