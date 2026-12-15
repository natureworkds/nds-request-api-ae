import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, mkdir, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { validateRootConfig } from '../../ae/src/cli/sources/source-config.js';
import { readSnapshot } from '../../ae/src/cli/snapshots/source-snapshot.js';
import { prepareGeneration } from '../../ae/src/cli/workflow/generation-plan.js';
import { readOwnedManifest } from '../../ae/src/cli/snapshots/manifest.js';
import { acquireProjectLock } from '../../ae/src/cli/transaction/project-lock.js';
import { commitTransaction } from '../../ae/src/cli/transaction/transaction.js';
import { seedAdoptedFixture } from '../fixtures/cli/workflow/snapshot-v3.mjs';
import { gitTextRules } from '../fixtures/cli/workflow/git-text-v3.mjs';
const rootPath = fileURLToPath(new URL('../../', import.meta.url));
const code = expected => error => error.diagnostic?.code === expected;
async function setup(run, tool) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds generation plan '));
  await writeFile(path.join(root, '.gitattributes'), gitTextRules);
  const config = validateRootConfig(
    {
      version: 1,
      formatting: { engine: tool ? 'auto' : 'ae-default' },
      sources: ['orders', 'reports'].map(id => ({
        id,
        origin: 'backend',
        output: `src/api/${id}`,
        spec: { type: 'file', path: id + '.json' }
      }))
    },
    root
  );
  await mkdir(path.join(root, 'node_modules'));
  // Internal source harness; same-tarball distribution acceptance remains separate.
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';
  await symlink(
    path.join(rootPath, 'ae'),
    path.join(root, 'node_modules/quasar-app-extension-nds-request-api'),
    linkType
  );
  if (tool) await symlink(path.join(rootPath, 'node_modules', tool), path.join(root, 'node_modules', tool), linkType);
  await writeFile(
    path.join(root, 'package.json'),
    JSON.stringify({ type: 'module', ...(tool ? { devDependencies: { [tool]: '0.49.0' } } : {}) })
  );
  for (const source of config.sources) {
    const spec = {
      openapi: '3.1.0',
      info: { title: source.id, version: '1' },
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
    await writeFile(path.join(root, source.id + '.json'), JSON.stringify(spec));
    await seedAdoptedFixture(root, source, config.formatting, {
      'GET /items': { group: 'items', operation: 'listItems' }
    });
  }
  const lock = await acquireProjectLock(root);
  const select = async ids => {
    const result = [];
    for (const id of ids) {
      const source = config.sources.find(source => source.id === id);
      const snapshot = await readSnapshot(root, id, 'baseline');
      result.push({ source, snapshot, adoptedNames: snapshot.names });
    }
    return result;
  };
  const commit = async (plan, ids) => {
    await plan.assertEnvironment();
    await commitTransaction(root, lock, {
      operation: 'generate',
      sourceIds: ids,
      outputRoots: plan.outputRoots,
      writes: plan.writes,
      readOnly: plan.readOnly
    });
    return readOwnedManifest(
      root,
      config.sources.map(source => source.id)
    );
  };
  try {
    await run({ root, config, lock, select, commit });
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
}

test('actual future-tree generation commits through the transaction and partial generation preserves unselected G/config/profile/bytes', async () =>
  setup(async ({ root, config, select, commit }) => {
    const selected = await select(['orders', 'reports']);
    const baselineBytes = await Promise.all(
      selected.flatMap(input =>
        ['openapi.json', 'names.json', 'meta.json'].map(name =>
          readFile(path.join(root, '.nds-api/baseline', input.source.id, name))
        )
      )
    );
    const initial = await prepareGeneration(root, config, selected);
    const owned = await commit(initial, ['orders', 'reports']);
    const originalB = {
      source: owned.manifest.sources.reports,
      files: Object.fromEntries(
        Object.entries(owned.manifest.files).filter(
          ([, entry]) => entry.sourceIds.length === 1 && entry.sourceIds[0] === 'reports'
        )
      )
    };
    const originalBText = await readFile(path.join(root, 'src/api/reports/index.ts'));
    config.sources[0].operationAliases['GET /items'] = 'fetchItems';
    config.sources[1].operationAliases['GET /does-not-exist'] = 'mustNotBeEvaluated';
    config.sources[1].origin = 'newHostOriginNotAdopted';
    config.sources[1].output = 'src/api/reports-next';
    config.sources[1].spec = {
      type: 'url',
      url: 'https://never-read.invalid/spec',
      format: 'auto',
      redirects: 'deny',
      headersEnv: { Authorization: 'MISSING_REPORTS_SPEC_TOKEN' }
    };
    const next = await prepareGeneration(root, config, await select(['orders']));
    assert.equal(next.facts.find(item => item.source.id === 'reports').names['GET /items'].operation, 'listItems');
    assert.equal(next.facts.find(item => item.source.id === 'reports').source.origin, 'backend');
    assert.equal(next.facts.find(item => item.source.id === 'orders').names['GET /items'].operation, 'fetchItems');
    const after = await commit(next, ['orders']);
    assert.deepEqual(after.manifest.sources.reports, originalB.source);
    for (const [file, entry] of Object.entries(originalB.files)) assert.deepEqual(after.manifest.files[file], entry);
    assert.deepEqual(await readFile(path.join(root, 'src/api/reports/index.ts')), originalBText);
    assert.ok(
      (await readFile(path.join(root, 'src/api/index.ts'), 'utf8')).includes('"./reports/index"') ||
        (await readFile(path.join(root, 'src/api/index.ts'), 'utf8')).includes("'./reports/index'")
    );
    assert.equal(
      next.writes.some(entry => entry.path.startsWith('src/api/reports/')),
      false
    );
    const afterBaseline = await Promise.all(
      selected.flatMap(input =>
        ['openapi.json', 'names.json', 'meta.json'].map(name =>
          readFile(path.join(root, '.nds-api/baseline', input.source.id, name))
        )
      )
    );
    assert.deepEqual(afterBaseline, baselineBytes);
    assert.equal((await readSnapshot(root, 'orders', 'baseline')).names['GET /items'].operation, 'listItems');
  }));

test('unknown targets or changed adopted inputs cannot reach formal publication', async () =>
  setup(async ({ root, config, lock, select }) => {
    await mkdir(path.join(root, 'src/api/orders'), { recursive: true });
    const target = path.join(root, 'src/api/orders/index.ts');
    await writeFile(target, 'host owned content');
    await assert.rejects(prepareGeneration(root, config, await select(['orders'])), code('GENERATED_TARGET_CONFLICT'));
    assert.equal(await readFile(target, 'utf8'), 'host owned content');
    await rm(path.join(root, 'src'), { recursive: true });
    const ready = await prepareGeneration(root, config, await select(['orders']));
    await writeFile(path.join(root, '.nds-api/baseline/orders/meta.json'), 'changed after prepare');
    await assert.rejects(
      commitTransaction(root, lock, {
        operation: 'generate',
        sourceIds: ['orders'],
        outputRoots: ready.outputRoots,
        writes: ready.writes,
        readOnly: ready.readOnly
      }),
      code('CLI_INPUT_CHANGED')
    );
    await assert.rejects(readFile(path.join(root, 'src/api/index.ts')), { code: 'ENOENT' });
  }));

test('host formatting participates in actual partial generation and its frozen inputs fence commitment', async () =>
  setup(async ({ root, config, select, commit, lock }) => {
    const formatPath = path.join(root, '.oxfmtrc.json');
    await writeFile(formatPath, '{"singleQuote":true}');
    const initial = await prepareGeneration(root, config, await select(['orders', 'reports']));
    const first = await commit(initial, ['orders', 'reports']);
    const retained = Object.fromEntries(
      Object.entries(first.manifest.files).filter(
        ([, file]) => file.sourceIds.length === 1 && file.sourceIds[0] === 'reports'
      )
    );
    const before = await readFile(path.join(root, 'src/api/reports/index.ts'));
    await writeFile(formatPath, '{"singleQuote":false}');
    const next = await prepareGeneration(root, config, await select(['orders']));
    assert.ok(
      Object.values(next.manifest.profiles).some(
        profile => profile.formatter.provider === 'host' && profile.formatter.name === 'oxfmt'
      )
    );
    for (const [file, record] of Object.entries(retained)) assert.deepEqual(next.manifest.files[file], record);
    await commit(next, ['orders']);
    assert.deepEqual(await readFile(path.join(root, 'src/api/reports/index.ts')), before);
    const ready = await prepareGeneration(root, config, await select(['orders']));
    await writeFile(formatPath, '{"singleQuote":true,"semi":false}');
    await assert.rejects(ready.assertEnvironment(), code('FORMAT_INPUT_CHANGED'));
    await assert.rejects(
      commitTransaction(root, lock, {
        operation: 'generate',
        sourceIds: ['orders'],
        outputRoots: ready.outputRoots,
        writes: ready.writes,
        readOnly: ready.readOnly
      }),
      code('CLI_INPUT_CHANGED')
    );
  }, 'oxfmt'));
