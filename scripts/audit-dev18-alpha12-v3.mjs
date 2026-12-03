import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const TARBALL = path.resolve('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

assert.equal(digest(await readFile(TARBALL)), ALPHA12_SHA);
const tarballAudit = await auditClientTarball(TARBALL, ['src/cli/bin.js', 'src/cli/generator.js']);
assert.equal(tarballAudit.sha256, ALPHA12_SHA);

const pkgJson = JSON.parse(await readFile('ae/package.json', 'utf8'));
assert.equal(pkgJson.version, '3.0.0-alpha.12');

const tarList = new Set(execFileSync('tar', ['-tzf', TARBALL], { encoding: 'utf8' }).split(/\r?\n/u).filter(Boolean));

const exportTargets = [];
for (const [subpath, spec] of Object.entries(pkgJson.exports)) {
  if (typeof spec === 'string') exportTargets.push({ subpath, kind: 'file', target: spec });
  else {
    for (const [kind, target] of Object.entries(spec)) exportTargets.push({ subpath, kind, target });
  }
}
for (const [cmd, target] of Object.entries(pkgJson.bin ?? {}))
  exportTargets.push({ subpath: 'bin:' + cmd, kind: 'bin', target });
exportTargets.push({ subpath: 'main', kind: 'main', target: pkgJson.main });
exportTargets.push({ subpath: 'types', kind: 'types', target: pkgJson.types });

const checkedExports = [];
for (const entry of exportTargets) {
  const rel = entry.target.replace(/^\.\//u, '');
  const wsPath = path.join('ae', rel);
  const tarEntry = 'package/' + rel;
  assert.ok(tarList.has(tarEntry), 'Missing tarball export entry: ' + tarEntry);
  const wsBytes = await readFile(wsPath);
  const tarBytes = execFileSync('tar', ['-xOf', TARBALL, tarEntry]);
  if (rel === 'package.json') {
    const tarPkg = JSON.parse(tarBytes.toString('utf8'));
    assert.equal(tarPkg.version, pkgJson.version);
    assert.deepEqual(tarPkg.exports, pkgJson.exports);
    assert.deepEqual(tarPkg.bin, pkgJson.bin);
    assert.equal(tarPkg.main, pkgJson.main);
    assert.equal(tarPkg.types, pkgJson.types);
  } else {
    assert.equal(digest(wsBytes), digest(tarBytes), 'Workspace vs tarball byte mismatch for ' + rel);
  }
  checkedExports.push({ ...entry, rel, sha256: digest(tarBytes), matchedTarball: true });
}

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
for (const dts of publicDts) {
  const wsSha = digest(await readFile(path.join('ae/dist/client', dts)));
  const tarSha = digest(execFileSync('tar', ['-xOf', TARBALL, 'package/dist/client/' + dts]));
  assert.equal(wsSha, tarSha, 'Mismatch in public d.ts: ' + dts);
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
const audit = {
  version: '1.0',
  date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date()),
  candidate: {
    version: pkgJson.version,
    sha256: ALPHA12_SHA,
    auditedClientModules: Object.keys(tarballAudit.hashes).length
  },
  exportsChecked: checkedExports.length,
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

await writeFile(
  process.argv[2] ?? 'docs/verification/dev18-alpha12-consistency-audit-20261201.json',
  JSON.stringify(audit, null, 2) + '\n'
);
console.log(
  JSON.stringify({
    exportsChecked: audit.exportsChecked,
    experimentStatuses: audit.experimentStatuses,
    acceptanceCriteriaStatuses: audit.acceptanceCriteriaStatuses,
    alpha12Reports: audit.alpha12ReportCount
  })
);
