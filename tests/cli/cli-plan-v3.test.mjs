import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArguments } from '../../ae/src/cli/commands/arguments.js';
import { validateRootConfig } from '../../ae/src/cli/sources/source-config.js';
import { planSources, selectSources } from '../../ae/src/cli/commands/source-plan.js';
import { initConfig } from '../../ae/src/cli/commands/init-config.js';
const config = validateRootConfig(
  {
    version: 1,
    sources: ['orders', 'reports'].map(id => ({
      id,
      origin: 'backend',
      output: `src/api/${id}`,
      spec: {
        type: 'url',
        url: `https://example.invalid/${id}`,
        headersEnv: { Authorization: `${id.toUpperCase()}_SPEC_TOKEN` }
      }
    }))
  },
  '/project'
);
const failure = (code, exitCode) => error => error?.diagnostic?.code === code && error.exitCode === exitCode;

test('argv parsing is strict, source choices are exact, repeated choices are sorted once', () => {
  assert.deepEqual(
    parseArguments(['check', '--source', 'reports', '--source=orders', '--source', 'orders']).requestedSourceIds,
    ['orders', 'reports']
  );
  for (const argv of [
    ['init', '--source', 'orders'],
    ['pull', '--source'],
    ['pull', '--source='],
    ['pull', '--source', 'orders,reports'],
    ['pull', '--source', 'ord*'],
    ['pull', 'orders'],
    ['check', '--watch'],
    ['apply', '--force'],
    ['generate', '--accept-renames'],
    ['pull', '--format=json'],
    ['diff', '--format=xml'],
    ['diff', '--code=true'],
    ['diff', '--code', '--code'],
    ['generate', '--config', 'other.json']
  ])
    assert.throws(() => parseArguments(argv), failure('CLI_ARGUMENT_INVALID', 2), JSON.stringify(argv));
  assert.throws(
    () => selectSources(parseArguments(['check', '--source', 'order']), config),
    failure('CLI_SOURCE_UNKNOWN', 2)
  );
  assert.equal(parseArguments(['--help']).help, true);
  assert.equal(parseArguments(['pull', '--help']).help, true);
});

test('one planner separates requested and actionable ranges and refuses partial state shrinkage', () => {
  const states = { orders: 'reviewing', reports: 'synced' };
  const diff = planSources(parseArguments(['diff']), config, states);
  assert.deepEqual(diff.requestedSourceIds, ['orders', 'reports']);
  assert.deepEqual(diff.actionableSourceIds, ['orders']);
  assert.equal(diff.skipped[0].sourceId, 'reports');
  assert.throws(
    () => planSources(parseArguments(['apply', '--source', 'reports']), config, states),
    failure('CLI_SOURCE_STATE_INVALID', 1)
  );
  assert.throws(
    () => planSources(parseArguments(['discard', '--source', 'orders', '--source', 'reports']), config, states),
    failure('CLI_SOURCE_STATE_INVALID', 1)
  );
  assert.throws(
    () => planSources(parseArguments(['generate']), config, states),
    failure('CLI_SOURCE_STATE_INVALID', 1)
  );
  assert.deepEqual(
    planSources(parseArguments(['generate', '--source', 'reports']), config, states).actionableSourceIds,
    ['reports']
  );
  assert.deepEqual(
    planSources(parseArguments(['apply']), config, { orders: 'synced', reports: 'empty' }).actionableSourceIds,
    []
  );
});

test('JSON output requires one actual candidate; only check/pull receive source-read capability', () => {
  for (const states of [
    { orders: 'synced', reports: 'empty' },
    { orders: 'reviewing', reports: 'reviewing' }
  ])
    assert.throws(
      () => planSources(parseArguments(['diff', '--format=json']), config, states),
      failure('CLI_REPORT_SCOPE_INVALID', 2)
    );
  assert.deepEqual(
    planSources(parseArguments(['diff', '--format=json']), config, { orders: 'reviewing', reports: 'synced' })
      .actionableSourceIds,
    ['orders']
  );
  for (const command of ['check', 'pull', 'diff', 'apply', 'discard', 'generate']) {
    const plan = planSources(parseArguments([command, '--source', 'orders']), config, {
      orders: command === 'generate' ? 'synced' : 'reviewing',
      reports: 'reviewing'
    });
    assert.equal(plan.readsCurrentSource, command === 'check' || command === 'pull');
    assert.deepEqual(plan.actionableSourceIds, ['orders']);
  }
});

test('init creates one valid template and preserves existing or concurrently created content', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds init '));
  try {
    const result = await Promise.all([initConfig(root), initConfig(root)]);
    assert.equal(result.filter(item => item.created).length, 1);
    validateRootConfig(JSON.parse(await readFile(path.join(root, 'nds-api.config.json'), 'utf8')), root);
    await writeFile(path.join(root, 'nds-api.config.json'), '{this is intentionally invalid');
    assert.equal((await initConfig(root)).created, false);
    assert.equal(await readFile(path.join(root, 'nds-api.config.json'), 'utf8'), '{this is intentionally invalid');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
