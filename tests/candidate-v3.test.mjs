import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, mkdir, rm, unlink, readdir } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { validateRootConfig } from '../ae/src/cli/source-config.js';
import { loadSource, stableJSON } from '../ae/src/cli/source-normalize.js';
import { prepareSnapshot, readSnapshot, sourceStates } from '../ae/src/cli/source-snapshot.js';
import { prepareCurrentSources, reviewingInput, prepareDiscardCandidates } from '../ae/src/cli/candidate-plan.js';
import { candidateInventory } from '../ae/src/cli/candidate-store.js';
import { createNameLock, readNameLock } from '../ae/src/cli/name-lock.js';
import { acquireProjectLock } from '../ae/src/cli/project-lock.js';
import { commitTransaction } from '../ae/src/cli/transaction.js';
import { sha256 } from '../ae/src/cli/local-files.js';
const code = expected => error => error.diagnostic?.code === expected;
const spec = {
  openapi: '3.1.0',
  info: { title: 'candidate', version: '1' },
  paths: {
    '/items': {
      get: {
        operationId: 'listItems',
        security: [],
        responses: {
          200: {
            description: 'ok',
            content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } }
          }
        }
      }
    }
  }
};
async function fixture(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds candidate '));
  const config = validateRootConfig(
    {
      version: 1,
      sources: [
        { id: 'orders', origin: 'backend', output: 'src/api/orders', spec: { type: 'file', path: 'source.json' } },
        {
          id: 'reports',
          origin: 'backend',
          output: 'src/api/reports',
          spec: {
            type: 'url',
            url: 'https://never-read.invalid/spec',
            headersEnv: { Authorization: 'REPORTS_TOKEN_NOT_SET' }
          }
        }
      ]
    },
    root
  );
  await writeFile(path.join(root, 'source.json'), stableJSON(spec));
  const lock = await acquireProjectLock(root);
  const publish = plan =>
    commitTransaction(root, lock, {
      operation: 'pull',
      sourceIds: ['orders'],
      outputRoots: [],
      writes: plan.writes,
      readOnly: plan.readOnly
    });
  try {
    await run({ root, config, lock, publish });
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
}
async function seedBaseline(root, config) {
  const snapshot = prepareSnapshot(await loadSource(root, config.sources[0]), config.sources[0], config.formatting);
  const names = createNameLock({ 'GET /items': { group: 'items', operation: 'listItems' } });
  const directory = path.join(root, '.nds-api/baseline/orders');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'openapi.json'), stableJSON(snapshot.canonical));
  await writeFile(path.join(directory, 'names.json'), stableJSON(names));
  await writeFile(
    path.join(directory, 'meta.json'),
    stableJSON({ ...snapshot.metadata, namesSha256: sha256(stableJSON(names)) })
  );
  return snapshot;
}

test('source selection isolates credentials; pull preparation publishes no partial files and transaction establishes reviewing', async () =>
  fixture(async ({ root, config, publish }) => {
    assert.equal((await sourceStates(root, ['orders'])).orders, 'empty');
    const result = await prepareCurrentSources(root, config, ['orders'], 'pull', {});
    assert.equal((await sourceStates(root, ['orders'])).orders, 'empty');
    assert.equal(result.results[0].changed, true);
    assert.equal(result.results[0].report.summary.conclusion, 'not-compared');
    await publish(result);
    assert.equal((await sourceStates(root, ['orders'])).orders, 'reviewing');
    const candidate = await readSnapshot(root, 'orders', 'candidates');
    assert.equal(candidate.specSha256, result.results[0].report.inputs.subject.specSha256);
    await unlink(path.join(root, 'source.json'));
    assert.equal(
      (await reviewingInput(root, config.sources[0], config.formatting)).candidate.specSha256,
      candidate.specSha256
    );
    const before = await readFile(path.join(root, '.nds-api/candidates/orders/openapi.json'));
    await writeFile(path.join(root, 'source.json'), stableJSON(spec));
    await assert.rejects(
      prepareCurrentSources(root, config, ['orders', 'reports'], 'pull', {}),
      code('SOURCE_ENV_MISSING')
    );
    assert.deepEqual(await readFile(path.join(root, '.nds-api/candidates/orders/openapi.json')), before);
  }));

test('unchanged adopted spec and naming are noop; alias changes create a naming candidate, frozen reads preserve adopted history', async () =>
  fixture(async ({ root, config, publish }) => {
    await seedBaseline(root, config);
    const baselineFiles = await Promise.all(
      ['openapi.json', 'names.json', 'meta.json'].map(name =>
        readFile(path.join(root, '.nds-api/baseline/orders', name))
      )
    );
    const check = await prepareCurrentSources(root, config, ['orders'], 'check', {});
    assert.equal(check.results[0].changed, false);
    assert.equal(check.writes.length, 0);
    config.sources[0].operationAliases['GET /items'] = 'fetchItems';
    const changed = await prepareCurrentSources(root, config, ['orders'], 'pull', {});
    assert.equal(changed.results[0].changed, true);
    await publish(changed);
    await unlink(path.join(root, 'source.json'));
    const candidate = await reviewingInput(root, config.sources[0], config.formatting);
    assert.equal(candidate.candidate.generationInputs.operationAliases['GET /items'], 'fetchItems');
    const adopted = await readSnapshot(root, 'orders', 'baseline');
    assert.equal(adopted.names['GET /items'].operation, 'listItems');
    const after = await Promise.all(
      ['openapi.json', 'names.json', 'meta.json'].map(name =>
        readFile(path.join(root, '.nds-api/baseline/orders', name))
      )
    );
    assert.deepEqual(after, baselineFiles);
    config.sources[0].operationAliases['GET /items'] = 'otherName';
    await assert.rejects(reviewingInput(root, config.sources[0], config.formatting), code('CANDIDATE_STALE'));
  }));

test('candidate auxiliary ownership, unknown files, malformed locks and incomplete snapshots fail closed', async () =>
  fixture(async ({ root, config, publish }) => {
    await publish(await prepareCurrentSources(root, config, ['orders'], 'pull', {}));
    const directory = path.join(root, '.nds-api/candidates/orders');
    const report = await readFile(path.join(directory, 'changes.json'));
    await writeFile(path.join(directory, 'changes.json'), '{}');
    await assert.rejects(reviewingInput(root, config.sources[0], config.formatting), code('CANDIDATE_FILE_CHANGED'));
    await writeFile(path.join(directory, 'changes.json'), report);
    await writeFile(path.join(directory, 'host-notes.txt'), 'keep');
    await assert.rejects(candidateInventory(root, 'orders'), code('CANDIDATE_FILE_UNKNOWN'));
    assert.equal(await readFile(path.join(directory, 'host-notes.txt'), 'utf8'), 'keep');
    await unlink(path.join(directory, 'host-notes.txt'));
    const names = createNameLock({ 'GET /items': { group: 'items', operation: 'listItems' } });
    assert.equal(readNameLock(names, 'orders')['GET /items'].operation, 'listItems');
    Object.values(names.operations)[0].path = '/other';
    assert.throws(() => readNameLock(names, 'orders'), code('NAME_LOCK_INVALID'));
    await unlink(path.join(directory, 'meta.json'));
    await assert.rejects(sourceStates(root, ['orders']), code('SNAPSHOT_INCOMPLETE'));
  }));

test('discard is recoverable deletion of selected candidate only; baseline and unrelated sources remain', async () =>
  fixture(async ({ root, config, lock, publish }) => {
    await seedBaseline(root, config);
    config.sources[0].operationAliases['GET /items'] = 'newName';
    await publish(await prepareCurrentSources(root, config, ['orders'], 'pull', {}));
    const metaPath = path.join(root, '.nds-api/baseline/orders/meta.json');
    const before = await readFile(metaPath);
    config.sources[0].operationAliases['GET /items'] = 'differentFromCandidate';
    const deletion = await prepareDiscardCandidates(root, ['orders']);
    await commitTransaction(root, lock, {
      operation: 'discard',
      sourceIds: ['orders'],
      outputRoots: [],
      writes: deletion.writes
    });
    assert.equal((await sourceStates(root, ['orders'])).orders, 'synced');
    assert.deepEqual(await readFile(metaPath), before);
    assert.deepEqual(await readdir(path.join(root, '.nds-api/candidates/orders')), []);
  }));
