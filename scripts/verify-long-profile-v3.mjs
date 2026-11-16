import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { longProfileBudget, plateau, repeatWindows } from './long-profile-window-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const file = path.resolve(process.argv[2] ?? 'docs/verification/dev16-long-20261109.json');
const record = JSON.parse(await readFile(file, 'utf8'));
assert.equal(record.version, 1);
assert.ok(record.completed && record.serviceStopped && record.browserStopped);
assert.deepEqual(record.budget, longProfileBudget);
assert.equal(path.basename(record.sampleEvidence.file), record.sampleEvidence.file);
const bytes = await readFile(path.join(path.dirname(file), record.sampleEvidence.file));
assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sampleEvidence.sha256);
const text = bytes.toString('utf8');
assert.ok(text.endsWith('\n') && !text.includes('\r'));
const [header, ...rows] = text.trimEnd().split('\n');
assert.deepEqual(header.split(','), record.sampleEvidence.columns);
assert.equal(rows.length, record.sampleEvidence.rows);
const samples = new Map(record.phases.map(phase => [phase.name, []]));
for (const row of rows) {
  const [name, ...values] = row.split(',');
  assert.ok(samples.has(name));
  assert.equal(values.length, record.sampleEvidence.columns.length - 1);
  assert.ok(values.every(value => value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0));
  samples
    .get(name)
    .push(Object.fromEntries(values.map((value, index) => [record.sampleEvidence.columns[index + 1], Number(value)])));
}
for (const phase of record.phases) {
  const rows = samples.get(phase.name);
  assert.equal(rows.length, phase.cycles);
  assert.equal(rows.length, phase.sampleRows);
  assert.ok(rows.every((row, index) => index === 0 || row.elapsedMs > rows[index - 1].elapsedMs));
  if (record.profile?.extended) {
    assert.deepEqual(repeatWindows(rows, phase.elapsedMs), phase.evaluations);
    assert.ok(phase.warmupElapsedMs >= 180000 && phase.elapsedMs >= 720000);
  } else assert.deepEqual(plateau(rows, phase.elapsedMs), phase.plateau);
}
for (const field of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(record.service[field], 0);
let comparison;
if (process.argv[3]) {
  const otherFile = path.resolve(process.argv[3]);
  const otherBytes = await readFile(otherFile);
  const other = JSON.parse(otherBytes);
  assert.ok(other.completed && other.serviceStopped && other.browserStopped && !other.failure);
  assert.equal(record.sha256, other.sha256);
  assert.deepEqual(record.budget, other.budget);
  assert.deepEqual(record.dist, other.dist);
  for (const key of ['source', 'fixtures', 'generated'])
    assert.deepEqual(record.preparation[key], other.preparation[key]);
  for (const key of ['product', 'revision', 'jsVersion']) assert.equal(record.browser[key], other.browser[key]);
  assert.deepEqual(
    new Set([...record.phases, ...other.phases].map(p => p.name)),
    new Set(['enabled', 'never-enabled'])
  );
  comparison = {
    other: path.basename(otherFile),
    sha256: createHash('sha256').update(otherBytes).digest('hex'),
    sameCandidateInputGeneratedDistBrowserAndBudget: true,
    scope: 'Metadata equality only; verify the other CSV separately. Separate runs do not establish causality.'
  };
}
console.log(
  JSON.stringify({
    csvRows: rows.length,
    sha256: record.sampleEvidence.sha256,
    phases: record.phases.map(p => ({ name: p.name, status: p.plateau.status })),
    ...(comparison ? { comparison } : {}),
    scope:
      'Durable CSV/hash/window conclusions verified without raw heaps or a browser; does not re-run pressure or validate snapshot ownership.'
  })
);
