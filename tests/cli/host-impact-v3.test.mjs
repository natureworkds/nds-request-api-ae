import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, symlink, access } from 'node:fs/promises';
import path from 'node:path';
import { cliFixture, schema } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { createHostSnapshot } from '../../ae/src/cli/analysis/host/host-snapshot.js';
import ts from 'typescript';
const ok = result => assert.equal(result.code, 0, result.stderr);
const selected = ['--source', 'orders'];
const compilerOptions = {
  target: 'ES2022',
  module: 'ESNext',
  moduleResolution: 'Bundler',
  strict: true,
  lib: ['ES2022', 'DOM', 'DOM.Iterable'],
  types: [],
  skipLibCheck: false
};
async function hostTypes(root, source, extra = {}) {
  await mkdir(path.join(root, 'src'), { recursive: true });
  await writeFile(
    path.join(root, 'tsconfig.json'),
    JSON.stringify({ compilerOptions, include: ['src/**/*.ts', 'src/**/*.vue'], ...extra })
  );
  await writeFile(path.join(root, 'src/app.ts'), source);
}
async function preview(invoke) {
  const result = await invoke(['diff', ...selected, '--code', '--format=json']);
  ok(result);
  return { report: JSON.parse(result.stdout), raw: result.stdout };
}

test('real CLI compares identical host source against G/new G; rename impact and existing errors are distinct and nonblocking', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, capture, json }) => {
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    const source =
      "import { api } from './api/index';\nconst existing: number = 'host-fixture-secret';\napi.orders.items.listItems();\n";
    await hostTypes(root, source);
    config.sources[0].operationAliases = { 'GET /items': 'fetchItems' };
    await writeConfig();
    ok(await invoke(['pull', ...selected]));
    const before = await capture();
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'complete', raw);
    assert.equal(report.hostImpact.counts.existing, 1, raw);
    assert.equal(report.hostImpact.counts.incompatible, 1, raw);
    assert.equal(report.hostImpact.counts.unattributed, 0, raw);
    const impact = report.analysis.issues.find(issue => issue.code === 'HOST_CALL_INCOMPATIBLE');
    assert.equal(impact.documentId, 'src/app.ts');
    assert.equal(impact.tsCode, 2339);
    assert.match(impact.pointer, /line:3:column:/u);
    assert.equal(raw.includes('host-fixture-secret'), false);
    assert.equal(raw.includes(root), false);
    assert.deepEqual(await capture(), before);
    const applied = await invoke(['apply', ...selected]);
    ok(applied);
    assert.match(applied.stdout, /HOST_CALL_INCOMPATIBLE/u);
    assert.equal(await readFile(path.join(root, 'src/app.ts'), 'utf8'), source);
    assert.equal(Object.values((await json('.nds-api/baseline/orders/names.json')).operations)[0].name, 'fetchItems');
    const adopted = await capture(['.nds-api/baseline']);
    await writeFile(path.join(root, 'src/app.ts'), source.replace('listItems', 'fetchItems'));
    const regenerated = await invoke(['generate', ...selected, '--preview']);
    ok(regenerated);
    assert.doesNotMatch(regenerated.stdout, /HOST_CALL_INCOMPATIBLE/u);
    assert.match(regenerated.stdout, /HOST_TYPES_EXISTING/u);
    assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
  }));

test('new required request parameters diagnose actual host calls; valid generation can still be applied', async () =>
  cliFixture(async ({ root, invoke }) => {
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    await hostTypes(root, "import { api } from './api/index';\napi.orders.items.listItems();\n");
    const changed = schema();
    changed.paths['/items'].get.parameters = [
      { name: 'limit', in: 'query', required: true, schema: { type: 'integer' } }
    ];
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(changed));
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'complete', raw);
    assert.ok(
      report.analysis.issues.some(issue => issue.code === 'HOST_CALL_INCOMPATIBLE' && issue.tsCode === 2554),
      raw
    );
    assert.ok(report.findings.some(finding => finding.ruleId === 'REQUEST_REQUIRED_ADDED'));
    ok(await invoke(['apply', ...selected]));
  }));

test('static JSONC/extends and path aliases are checked in final paths without writing host source', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    await mkdir(path.join(root, 'config'));
    await writeFile(path.join(root, 'config/base.json'), JSON.stringify({ compilerOptions }));
    await hostTypes(root, "import { api } from '@api/index';\napi.orders.items.listItems();\n");
    await writeFile(
      path.join(root, 'tsconfig.json'),
      `{ // static host config\n"extends":"./config/base.json","compilerOptions":{"paths":{"@api/*":["./src/api/*"]}},"include":["src/**/*.ts"]\n}`
    );
    config.sources[0].operationAliases = { 'GET /items': 'renamed' };
    await writeConfig();
    ok(await invoke(['pull', ...selected]));
    const before = await capture(['src/app.ts', 'tsconfig.json', 'config/base.json', 'src/api', '.nds-api/baseline']);
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'complete', raw);
    assert.equal(report.hostImpact.counts.incompatible, 1, raw);
    assert.deepEqual(
      await capture(['src/app.ts', 'tsconfig.json', 'config/base.json', 'src/api', '.nds-api/baseline']),
      before
    );
  }));

test('unsupported Vue/plugin/reference configs report unavailable, execute no host module, and never block legal adoption', async t => {
  for (const kind of ['vue', 'plugin', 'references'])
    await t.test(kind, async () =>
      cliFixture(async ({ root, invoke }) => {
        await hostTypes(root, 'export const value = 1;\n');
        if (kind === 'vue')
          await writeFile(
            path.join(root, 'src/App.vue'),
            '<script setup lang="ts">throw new Error("must-not-execute")</script>'
          );
        if (kind === 'plugin') {
          await writeFile(
            path.join(root, 'dangerous-plugin.js'),
            "import {writeFileSync} from 'node:fs'; writeFileSync('host-executed','secret'); throw new Error('plugin-secret');"
          );
          await hostTypes(root, 'export const value = 1;\n', {
            compilerOptions: { ...compilerOptions, plugins: [{ name: './dangerous-plugin.js' }] }
          });
        }
        if (kind === 'references')
          await hostTypes(root, 'export const value = 1;\n', { references: [{ path: '../outside' }] });
        ok(await invoke(['pull', ...selected]));
        const { report, raw } = await preview(invoke);
        assert.equal(report.hostImpact.status, 'unavailable', raw);
        assert.equal(report.analysis.client, 'partial');
        assert.ok(report.analysis.issues.some(issue => issue.code === 'HOST_TYPECHECK_UNAVAILABLE'));
        assert.equal(raw.includes('plugin-secret'), false);
        await assert.rejects(access(path.join(root, 'host-executed')), { code: 'ENOENT' });
        ok(await invoke(['apply', ...selected]));
      })
    );
});

test('source symlinks and changed inputs never become a compatibility proof', async () =>
  cliFixture(async ({ root, invoke }) => {
    await hostTypes(root, 'export const value = 1;\n');
    const mirror = path.join(root, '.nds-api/preview/snapshot-fixture');
    const snapshot = createHostSnapshot(root, mirror, []);
    snapshot.parse('tsconfig.json');
    await writeFile(path.join(root, 'src/app.ts'), 'export const value = 2;\n');
    assert.throws(() => snapshot.assertCurrent(), /HOST_INPUT_CHANGED/u);
    try {
      await symlink(path.join(root, 'orders.json'), path.join(root, 'src/linked.json'));
    } catch (error) {
      if (process.platform !== 'win32' || error?.code !== 'EPERM') throw error;
      await mkdir(path.join(root, 'linked-dir'));
      await symlink(path.join(root, 'linked-dir'), path.join(root, 'src/linked.json'), 'junction');
    }
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'unavailable', raw);
    assert.match(raw, /HOST_SOURCE_SYMLINK/u);
    ok(await invoke(['apply', ...selected]));
  }));

test('new diagnostics without symbol/type proof stay unattributed instead of becoming API breaking findings', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke }) => {
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    await hostTypes(
      root,
      "import { api } from './api/index';\ntype Names = keyof typeof api.orders.items;\nconst conditional: Names extends 'listItems' ? number : string = 1;\n"
    );
    config.sources[0].operationAliases = { 'GET /items': 'newName' };
    await writeConfig();
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'partial', raw);
    assert.equal(report.hostImpact.counts.unattributed, 1, raw);
    assert.equal(report.hostImpact.counts.incompatible, 0, raw);
    assert.ok(report.analysis.issues.some(issue => issue.code === 'HOST_TYPES_UNATTRIBUTED'));
    ok(await invoke(['apply', ...selected]));
  }));

test('unchecked JavaScript cannot produce a complete host compatibility conclusion', async () =>
  cliFixture(async ({ root, invoke }) => {
    await hostTypes(root, 'export const checked = 1;\n', {
      compilerOptions: { ...compilerOptions, allowJs: true, checkJs: false },
      include: ['src/**/*']
    });
    await writeFile(path.join(root, 'src/unchecked.js'), 'export const unchecked = 1;\n');
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'partial', raw);
    assert.match(raw, /HOST_UNCHECKED_SOURCE/u);
    ok(await invoke(['apply', ...selected]));
  }));

test('JavaScript hosts can use jsconfig/checkJs for real generated API call diagnostics', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke }) => {
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    await writeFile(
      path.join(root, 'jsconfig.json'),
      JSON.stringify({
        compilerOptions: { ...compilerOptions, allowJs: true, checkJs: true },
        include: ['src/**/*.js']
      })
    );
    await writeFile(
      path.join(root, 'src/app.js'),
      "import { api } from './api/index';\napi.orders.items.listItems();\n"
    );
    config.sources[0].operationAliases = { 'GET /items': 'fetchItems' };
    await writeConfig();
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.config, 'jsconfig.json');
    assert.equal(report.hostImpact.status, 'complete', raw);
    assert.equal(report.hostImpact.counts.incompatible, 1, raw);
    ok(await invoke(['apply', ...selected]));
  }));

test('escaping include patterns are rejected before the filesystem glob can scan adjacent projects', async () =>
  cliFixture(async ({ root }) => {
    const original = ts.sys.readDirectory;
    let calls = 0;
    // Trap instead of performing any outside scan even if the guard regresses.
    ts.sys.readDirectory = () => {
      calls++;
      throw new Error('FS_GLOB_MUST_NOT_START');
    };
    try {
      for (const [index, pattern] of [
        '../../**/*.ts',
        '..\\..\\**\\*.ts',
        path.resolve(root, '../outside/**/*.ts')
      ].entries()) {
        await hostTypes(root, 'export const value = 1;\n', { include: [pattern] });
        const snapshot = createHostSnapshot(root, path.join(root, '.nds-api/preview/pattern-' + index), []);
        assert.throws(() => snapshot.parse('tsconfig.json'), /HOST_CONFIG_EXTERNAL_ROOT/u);
      }
      assert.equal(calls, 0);
    } finally {
      ts.sys.readDirectory = original;
    }
  }));

test('unresolved host modules keep useful diagnostics but make the host conclusion partial', async () =>
  cliFixture(async ({ root, invoke }) => {
    await hostTypes(root, "import { value } from '../../outside-fixture';\nexport const result = value;\n");
    ok(await invoke(['pull', ...selected]));
    const { report, raw } = await preview(invoke);
    assert.equal(report.hostImpact.status, 'partial', raw);
    assert.ok(report.hostImpact.counts.existing > 0);
    assert.match(raw, /HOST_DEPENDENCY_TYPES_UNRESOLVED/u);
    ok(await invoke(['apply', ...selected]));
  }));
