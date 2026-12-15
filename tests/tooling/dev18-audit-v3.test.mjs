import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFile, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const archive = 'nds-request-api-3.0.0-alpha.12.tgz';
const script = path.join(root, 'scripts/audit-dev18-alpha12-v3.mjs');

test('the same candidate produces a fresh audit without replacing history or recording a mismatched workspace', async t => {
  const base = await mkdtemp(path.join(tmpdir(), 'nds audit '));
  t.after(() => rm(base, { recursive: true, force: true }));
  const cwd = path.join(base, 'nds-request-api-ae');
  const vendor = path.join(base, 'nds-web-templ/vendor');
  const recordDir = path.join(cwd, 'docs/verification');
  for (const dir of [vendor, path.join(cwd, 'ae'), path.join(cwd, 'docs/tasks'), recordDir])
    await mkdir(dir, { recursive: true });
  await copyFile(path.resolve(root, '../nds-web-templ/vendor', archive), path.join(vendor, archive));
  execFileSync('tar', ['-xzf', '../nds-web-templ/vendor/' + archive, '--strip-components=1', '-C', 'ae'], { cwd });
  const ledger = { version: 'fixture', experiments: [], acceptance: [] };
  await writeFile(path.join(cwd, 'docs/tasks/nds-api-rebuild-acceptance.json'), JSON.stringify(ledger));
  const history = path.join(recordDir, 'dev18-alpha12-consistency-audit-20261201.json');
  await writeFile(history, 'original evidence\n');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });

  const before = Date.now();
  const readOnly = run();
  assert.equal(readOnly.status, 0, readOnly.stderr);
  const summary = JSON.parse(readOnly.stdout);
  assert.ok(Date.parse(summary.auditedAt) >= before && Date.parse(summary.auditedAt) <= Date.now());
  assert.equal(summary.date, summary.auditedAt.slice(0, 10));
  assert.deepEqual(summary.environment, { platform: process.platform, arch: process.arch, node: process.version });
  assert.equal(summary.exportsChecked, 25);
  assert.equal(summary.publicDeclarationsChecked, 8);
  assert.equal(await readFile(history, 'utf8'), 'original evidence\n');

  const explicit = run('--artifact', path.join(vendor, archive), '--sha256', summary.candidate.sha256);
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.deepEqual(JSON.parse(explicit.stdout).candidate, summary.candidate);
  const wrongHash = run('--artifact', path.join(vendor, archive), '--sha256', '0'.repeat(64));
  assert.notEqual(wrongHash.status, 0);
  assert.notEqual(run('--artifact', path.join(vendor, archive)).status, 0);

  const output = path.join(cwd, '.workbuddy/round one/report.json');
  const saved = run('--output', output);
  assert.equal(saved.status, 0, saved.stderr);
  assert.equal(await readFile(output, 'utf8'), saved.stdout);
  const duplicate = run('--output', output);
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /EEXIST/u);
  assert.equal(await readFile(output, 'utf8'), saved.stdout);

  await appendFile(path.join(cwd, 'ae/dist/client/index.d.ts'), '\n// changed\n');
  const rejectedPath = path.join(cwd, '.workbuddy/rejected.json');
  const drift = run('--output', rejectedPath);
  assert.notEqual(drift.status, 0);
  assert.match(drift.stderr, /byte mismatch for dist\/client\/index\.d\.ts/u);
  await assert.rejects(readFile(rejectedPath), { code: 'ENOENT' });
});
