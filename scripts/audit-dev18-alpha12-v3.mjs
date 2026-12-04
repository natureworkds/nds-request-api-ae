import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { auditClientTarball, auditTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const { values } = parseArgs({
  options: { output: { type: 'string' }, artifact: { type: 'string' }, sha256: { type: 'string' } }
});
if (values.artifact || values.sha256) {
  assert.ok(values.artifact && values.sha256, 'Pass both --artifact and its recorded --sha256');
  assert.match(values.sha256, /^[a-f0-9]{64}$/u);
}
const TARBALL = values.artifact ?? '../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz';
const expectedSha256 = values.sha256 ?? ALPHA12_SHA;

assert.equal(digest(await readFile(TARBALL)), expectedSha256);
const tarballAudit = await auditClientTarball(TARBALL, ['src/cli/bin.js', 'src/cli/generator.js']);
assert.equal(tarballAudit.sha256, expectedSha256);

const pkgJson = JSON.parse(await readFile('ae/package.json', 'utf8'));
assert.equal(pkgJson.version, tarballAudit.version, 'Workspace must match the selected frozen candidate');

const packedManifest = JSON.parse(execFileSync('tar', ['-xOf', TARBALL, 'package/package.json'], { encoding: 'utf8' }));
for (const key of ['version', 'exports', 'bin', 'main', 'types'])
  assert.deepEqual(pkgJson[key], packedManifest[key], 'Workspace vs tarball manifest mismatch for ' + key);

const exportTargets = Object.values(pkgJson.exports).flatMap(spec =>
  typeof spec === 'string' ? [spec] : Object.values(spec)
);
exportTargets.push(...Object.values(pkgJson.bin ?? {}), pkgJson.main, pkgJson.types);

const publicDts = [
  'index.d.ts',
  'core.d.ts',
  'generated.d.ts',
  'auth.d.ts',
  'sse.d.ts',
  'ws.d.ts',
  'quasar.d.ts',
  'quasar-boot.d.ts'
];
const publicFiles = new Set([
  ...exportTargets.map(target => target.replace(/^\.\//u, '')),
  ...publicDts.map(name => 'dist/client/' + name)
]);
const { hashes } = await auditTarball(TARBALL, [...publicFiles]);
for (const rel of publicFiles) {
  if (rel === 'package.json') continue; // Packing normalizes package.json. Its public fields were checked above.
  const bytes = await readFile(path.join('ae', rel));
  assert.equal(digest(bytes), hashes[rel], 'Workspace vs tarball byte mismatch for ' + rel);
}

const acceptance = JSON.parse(await readFile('docs/tasks/nds-api-rebuild-acceptance.json', 'utf8'));
const countStatuses = items =>
  items.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

const missingEvidencePaths = [];
const allEvidencePaths = new Set();
for (const group of [acceptance.experiments, acceptance.acceptance]) {
  for (const item of group) {
    for (const ev of item.evidence ?? []) {
      allEvidencePaths.add(ev.path);
      const candidatePath = path.resolve(ev.path);
      const devDocPath = path.resolve('docs/development', ev.path);
      let found = false;
      for (const p of [candidatePath, devDocPath]) {
        try {
          await access(p);
          found = true;
          break;
        } catch {}
      }
      if (!found) missingEvidencePaths.push({ itemId: item.id, path: ev.path });
    }
  }
}
assert.deepEqual(missingEvidencePaths, [], 'Broken acceptance evidence paths: ' + JSON.stringify(missingEvidencePaths));

const alpha12Reports = (await readdir('docs/verification'))
  .filter(name => name.includes('alpha12') && name.endsWith('.md'))
  .sort();
const auditedAt = new Date().toISOString();
const audit = {
  version: '1.1',
  date: auditedAt.slice(0, 10),
  auditedAt,
  environment: { platform: process.platform, arch: process.arch, node: process.version },
  candidate: {
    version: pkgJson.version,
    sha256: expectedSha256,
    auditedClientModules: Object.keys(tarballAudit.hashes).length
  },
  exportsChecked: exportTargets.length,
  publicDeclarationsChecked: publicDts.length,
  acceptanceVersion: acceptance.version,
  experimentsTotal: acceptance.experiments.length,
  experimentStatuses: countStatuses(acceptance.experiments),
  acceptanceCriteriaTotal: acceptance.acceptance.length,
  acceptanceCriteriaStatuses: countStatuses(acceptance.acceptance),
  uniqueEvidencePaths: allEvidencePaths.size,
  missingEvidencePaths: 0,
  alpha12ReportCount: alpha12Reports.length,
  alpha12Reports
};

const report = JSON.stringify(audit, null, 2) + '\n';
if (values.output !== undefined) {
  const file = path.resolve(values.output);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, report, { flag: 'wx' });
}
process.stdout.write(report);
