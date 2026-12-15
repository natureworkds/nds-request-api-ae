import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, access, readdir } from 'node:fs/promises';
import path from 'node:path';
import { cliFixture, schema, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
const ok = result => assert.equal(result.code, 0, result.stderr);

test('real command child: help/invalid argv/unknown selection do not create state; init preserves malformed root bytes', async () =>
  cliFixture(async ({ root, invoke }) => {
    ok(await invoke(['--help']));
    const invalid = await invoke(['check', '--watch']);
    assert.equal(invalid.code, 2);
    assert.equal(diagnostic(invalid).code, 'CLI_ARGUMENT_INVALID');
    const unknown = await invoke(['check', '--source', 'no-such-source']);
    assert.equal(unknown.code, 2);
    assert.equal(diagnostic(unknown).code, 'CLI_SOURCE_UNKNOWN');
    await assert.rejects(access(path.join(root, '.nds-api')), { code: 'ENOENT' });
    const raw = '{not json';
    await writeFile(path.join(root, 'nds-api.config.json'), raw);
    ok(await invoke(['init']));
    assert.equal(await readFile(path.join(root, 'nds-api.config.json'), 'utf8'), raw);
    await rm(path.join(root, 'nds-api.config.json'));
    ok(await invoke(['init']));
    assert.equal(JSON.parse(await readFile(path.join(root, 'nds-api.config.json'), 'utf8')).version, 1);
  }));

test('actual check/pull/diff/code/apply/generate/discard obey state, source isolation, raw JSON and read-only baseline', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, json, capture }) => {
    config.sources[1].spec = {
      type: 'url',
      url: 'https://never-read.invalid/spec',
      headersEnv: { Authorization: 'UNSELECTED_TOKEN_MUST_NOT_READ' }
    };
    await writeConfig();
    ok(await invoke(['check', '--source', 'orders']));
    assert.deepEqual(await capture(), {});
    ok(await invoke(['pull', '--source', 'orders']));
    assert.equal((await json('.nds-api/candidates/orders/meta.json')).sourceId, 'orders');
    assert.ok(Array.isArray((await json('.nds-api/suggested/orders/operation-policy.suggested.json')).authReview));
    const diff = await invoke(['diff', '--source', 'orders', '--format=json']);
    ok(diff);
    assert.equal(JSON.parse(diff.stdout).reportVersion, 1);
    const before = await capture();
    ok(await invoke(['diff', '--source', 'orders', '--code']));
    assert.deepEqual(await capture(), before);
    ok(await invoke(['apply', '--source', 'orders']));
    const adopted = await capture();
    assert.ok(Object.keys(adopted).some(file => file === 'src/api/index.ts'));
    assert.equal((await json('.nds-api/baseline/orders/meta.json')).generationInputs.sourceId, 'orders');
    assert.deepEqual(await readdir(path.join(root, '.nds-api/candidates/orders')), []);
    assert.equal((await readdir(path.join(root, '.nds-api/reports/orders'))).length, 1);
    const noCandidate = await invoke(['diff', '--source', 'orders']);
    assert.equal(noCandidate.code, 1);
    assert.equal(diagnostic(noCandidate).code, 'CLI_SOURCE_STATE_INVALID');
    const emptyJSON = await invoke(['diff', '--format=json']);
    assert.equal(emptyJSON.code, 2);
    assert.equal(emptyJSON.stdout, '');
    await rm(path.join(root, 'orders.json'));
    ok(await invoke(['generate', '--source', 'orders', '--preview']));
    assert.deepEqual(await capture(), adopted);
    ok(await invoke(['generate', '--source', 'orders']));
    assert.deepEqual(await capture(), adopted);
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(schema('renamedUpstream')));
    ok(await invoke(['pull', '--source', 'orders']));
    ok(await invoke(['discard', '--source', 'orders']));
    assert.deepEqual(await capture(), adopted);
  }));

test('generate changes formal G without changing N; later apply records history without double-reporting a rename', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, json, capture }) => {
    ok(await invoke(['pull', '--source', 'orders']));
    ok(await invoke(['apply', '--source', 'orders']));
    const original = await capture();
    config.sources[0].operationAliases = { 'GET /items': 'fetchItems' };
    await writeConfig();
    ok(await invoke(['generate', '--source', 'orders']));
    const afterGenerate = await capture();
    for (const [file, hash] of Object.entries(original).filter(([file]) => file.startsWith('.nds-api/baseline/')))
      assert.equal(afterGenerate[file], hash);
    ok(await invoke(['pull', '--source', 'orders']));
    const applied = await invoke(['apply', '--source', 'orders']);
    ok(applied);
    const after = await capture();
    for (const [file, hash] of Object.entries(afterGenerate).filter(([file]) => file.startsWith('src/api/')))
      assert.equal(after[file], hash);
    const reports = await readdir(path.join(root, '.nds-api/reports/orders'));
    const named = [];
    for (const file of reports) {
      const report = await json('.nds-api/reports/orders/' + file);
      if (report.naming?.adoptedAfter['GET /items']?.operation === 'fetchItems') named.push(report);
    }
    assert.equal(named.length, 1);
    assert.equal(named[0].naming.adoptedBefore['GET /items'].operation, 'listItems');
    assert.equal(named[0].naming.formalBefore['GET /items'].operation, 'fetchItems');
    assert.equal(
      named[0].findings.some(finding => finding.ruleId === 'CLIENT_EXPORT_REMOVED'),
      false
    );
  }));

test('multi-source scope and batch failures never publish half; formatter errors do not block plain schema commands', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
    config.formatting.engine = 'auto';
    await writeConfig();
    await writeFile(path.join(root, 'package.json'), '{"devDependencies":{"oxfmt":"0.49.0","prettier":"3.6.2"}}');
    ok(await invoke(['pull']));
    const multiple = await invoke(['diff', '--format=json', '--out', 'should-not-write.json']);
    assert.equal(multiple.code, 2);
    assert.equal(diagnostic(multiple).code, 'CLI_REPORT_SCOPE_INVALID');
    await assert.rejects(access(path.join(root, 'should-not-write.json')), { code: 'ENOENT' });
    const failed = await invoke(['apply']);
    assert.equal(failed.code, 1);
    assert.equal(diagnostic(failed).code, 'FORMAT_ENGINE_AMBIGUOUS');
    assert.deepEqual(await capture(), {});
    ok(await invoke(['diff', '--source', 'orders', '--format=markdown', '--out', 'report.md']));
    assert.ok((await readFile(path.join(root, 'report.md'), 'utf8')).includes('orders:'));
    const forbidden = await invoke(['diff', '--source', 'orders', '--out', 'nds-api.config.json']);
    assert.equal(forbidden.code, 1);
    assert.equal(diagnostic(forbidden).code, 'CLI_REPORT_OUTPUT_INVALID');
    config.formatting.engine = 'ae-default';
    await writeConfig();
    const stale = await invoke(['apply', '--source', 'orders']);
    assert.equal(stale.code, 1);
    assert.equal(diagnostic(stale).code, 'CANDIDATE_STALE');
    ok(await invoke(['pull']));
    ok(await invoke(['apply']));
    const installed = await capture();
    assert.ok(installed['src/api/reports/reports.ts']);
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(schema('nextOrders')));
    await writeFile(path.join(root, 'reports.json'), JSON.stringify(schema('nextReports')));
    ok(await invoke(['pull']));
    await writeFile(path.join(root, 'src/api/reports/index.ts'), 'host edit');
    const before = await capture();
    const unknown = await invoke(['apply']);
    assert.equal(unknown.code, 1);
    assert.equal(diagnostic(unknown).code, 'GENERATED_FILE_CHANGED');
    assert.deepEqual(await capture(), before);
  }));
