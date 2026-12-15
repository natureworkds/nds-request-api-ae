import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { cliFixture, schema, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
const ok = result => assert.equal(result.code, 0, result.stderr);
const select = ['--source', 'orders'];

test('actual apply keeps RENAME/MOVE locked by default; accept flags are independent and aliases win', async t => {
  for (const [flags, group, name, alias] of [
    [[], 'beforeGroup', 'listItems', false],
    [['--accept-renames'], 'beforeGroup', 'nextItems', false],
    [['--accept-moves'], 'afterGroup', 'listItems', false],
    [['--accept-renames', '--accept-moves'], 'afterGroup', 'nextItems', false],
    [['--accept-renames', '--accept-moves'], 'chosenGroup', 'chosenItems', true]
  ])
    await t.test(alias ? 'explicit aliases' : flags.join(' ') || 'default', async () =>
      cliFixture(async fixture => {
        const { root, config, writeConfig, invoke, json } = fixture;
        const original = schema();
        original.paths['/items'].get.tags = ['beforeGroup'];
        await writeFile(path.join(root, 'orders.json'), JSON.stringify(original));
        ok(await invoke(['pull', ...select]));
        ok(await invoke(['apply', ...select]));
        original.paths['/items'].get.operationId = 'nextItems';
        original.paths['/items'].get.tags = ['afterGroup'];
        await writeFile(path.join(root, 'orders.json'), JSON.stringify(original));
        if (alias) {
          config.sources[0].grouping = { by: 'tag', aliases: { afterGroup: 'chosenGroup' } };
          config.sources[0].operationAliases = { 'GET /items': 'chosenItems' };
          await writeConfig();
        }
        ok(await invoke(['pull', ...select]));
        const preview = await invoke(['diff', ...select, '--code', '--format=json', '--with-docs']);
        ok(preview);
        const report = JSON.parse(preview.stdout);
        assert.equal(report.naming.formalBefore['GET /items'].operation, 'listItems');
        assert.equal(report.naming.adoptedAfter['GET /items'].operation, alias ? 'chosenItems' : 'listItems');
        assert.equal(report.operationSummaries['GET /items'], 'List fixture items');
        assert.ok(report.findings.some(item => item.ruleId === 'OPERATION_ID_CHANGED'));
        ok(await invoke(['apply', ...select, ...flags]));
        const lock = await json('.nds-api/baseline/orders/names.json');
        assert.deepEqual(Object.values(lock.operations), [{ group, name, method: 'GET', path: '/items' }]);
        const applied = await invoke(['diff', '--out', 'noop.md']);
        ok(applied);
        assert.equal(applied.stdout, '');
        assert.match(await readFile(path.join(root, 'noop.md'), 'utf8'), /没有待处理候选/u);
      })
    );
});

test('pull suggestions require manual auth adoption; CLI never executes host runtime or package scripts', async () =>
  cliFixture(async ({ root, invoke, json, capture }) => {
    const document = schema();
    document.paths['/login'] = document.paths['/items'];
    delete document.paths['/items'];
    delete document.paths['/login'].get.security;
    document.paths['/login'].get.responses['401'] = { description: 'unauthorized' };
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(document));
    await writeFile(path.join(root, 'nds-api.runtime.ts'), 'throw new Error("HOST_RUNTIME_MUST_NOT_EXECUTE");');
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({
        type: 'module',
        scripts: {
          prepare: 'touch host-script-executed',
          fmt: 'touch host-script-executed'
        }
      })
    );
    const checked = await invoke(['check', ...select]);
    ok(checked);
    assert.match(checked.stdout, /首次未采用; spec changed/u);
    assert.doesNotMatch(checked.stdout, /analysis|BREAKING/u);
    assert.deepEqual(await capture(['.nds-api/candidates', '.nds-api/suggested', '.nds-api/baseline', 'src/api']), {});
    ok(await invoke(['pull', ...select]));
    const policy = await json('.nds-api/suggested/orders/operation-policy.suggested.json');
    assert.equal(policy.authReview[0].requiresManualConfirmation, true);
    assert.equal(policy.operationPolicy['GET /login'], undefined);
    assert.ok(policy.issues.some(issue => issue.code === 'SECURITY_METADATA_MISSING'));
    const before = await readFile(path.join(root, 'nds-api.config.json'));
    ok(await invoke(['apply', ...select]));
    assert.deepEqual(await readFile(path.join(root, 'nds-api.config.json')), before);
    await assert.rejects(access(path.join(root, 'host-script-executed')), { code: 'ENOENT' });
  }));

test('mixed SSE and invalid projections fail without adoption; explicit identity projection is supported', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
    const document = schema();
    document.paths['/items'].get.responses[200].content = {
      'text/event-stream': { schema: { type: 'string' } },
      'application/json': { schema: { type: 'string' } }
    };
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(document));
    ok(await invoke(['pull', ...select]));
    const before = await capture(['.nds-api/candidates', '.nds-api/baseline', 'src/api']);
    const stream = await invoke(['apply', ...select]);
    assert.equal(stream.code, 1);
    assert.equal(diagnostic(stream).code, 'GENERATION_STREAM_RESPONSE_UNSUPPORTED');
    assert.deepEqual(await capture(['.nds-api/candidates', '.nds-api/baseline', 'src/api']), before);
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(schema()));
    config.sources[0].response = { unwrap: [{ when: { always: true }, path: '/missing' }] };
    await writeConfig();
    ok(await invoke(['pull', ...select]));
    const projection = await invoke(['apply', ...select]);
    assert.equal(projection.code, 1);
    assert.equal(diagnostic(projection).code, 'UNWRAP_UNSUPPORTED');
    assert.deepEqual(await capture(), {});
    config.sources[0].response.unwrap[0].path = '';
    await writeConfig();
    ok(await invoke(['pull', ...select]));
    ok(await invoke(['apply', ...select]));
    assert.ok(Object.keys(await capture()).length > 0);
  }));
