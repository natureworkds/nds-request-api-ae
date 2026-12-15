import assert from 'node:assert/strict';
import { writeFile, readFile, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cliFixture, schema } from '../workflow/cli-host-v3.mjs';
import { prepareRegeneration } from '../../../../ae/src/cli/workflow/adoption-plan.js';
import { validateRootConfig } from '../../../../ae/src/cli/sources/source-config.js';
import { verifyGeneratedUsage } from '../usage/generator-integrity-v3.mjs';
const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const execute = promisify(execFile),
  selected = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);
const callCode = `import {createNdsAPI} from 'quasar-app-extension-nds-request-api';
import {createGeneratedApi} from '../src/api/factory.ts';
globalThis.window={location:new URL(process.argv[2])};
const instance=await createNdsAPI({origins:[{tag:'backend',baseURL:process.argv[2],auth:'none'}]});
try{const result=await createGeneratedApi(instance).orders.default.listItems();
process.stdout.write(JSON.stringify(result instanceof Blob?{blob:await result.text()}:result));}finally{instance.destroy();}`;
export async function e17WorkflowEvidence() {
  return cliFixture(async ({ root, config, writeConfig, invoke, capture, json }) => {
    config.sources.splice(1);
    config.sources[0].grouping = { by: 'single' };
    await writeConfig();
    const original = schema();
    original.paths['/other'] = schema('getOther').paths['/items'];
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(original));
    const requests = [],
      reports = {};
    const server = http.createServer((req, res) => {
      requests.push({ method: req.method, path: req.url });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(['fixture']));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      ok(await invoke(['check', ...selected]));
      ok(await invoke(['pull', ...selected]));
      const first = await invoke(['diff', ...selected, '--format=json']);
      ok(first);
      reports.first = JSON.parse(first.stdout);
      assert.equal(reports.first.summary.conclusion, 'not-compared');
      ok(await invoke(['apply', ...selected]));
      await writeFile(
        path.join(root, 'src/app.ts'),
        "import {api} from './api';\nconst items: string[] = await api.orders.default.listItems();\n"
      );
      await verifyGeneratedUsage(root, 'e17-usage.ts.txt');
      await writeFile(path.join(root, '.nds-api/e17-call.mjs'), callCode);
      const call = async () => {
        const result = await execute(
          process.execPath,
          [
            '--import',
            pathToFileURL(path.join(repository, 'node_modules/tsx/dist/loader.mjs')).href,
            path.join(root, '.nds-api/e17-call.mjs'),
            `http://127.0.0.1:${server.address().port}/runtime`
          ],
          { cwd: root, timeout: 30000 }
        );
        return JSON.parse(result.stdout);
      };
      assert.deepEqual(await call(), ['fixture']);
      original.paths['/items'].get.operationId = 'nextItems';
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(original));
      const before = await capture();
      ok(await invoke(['pull', ...selected]));
      const renamed = await invoke(['diff', ...selected, '--code', '--format=json']);
      ok(renamed);
      reports.lockedName = JSON.parse(renamed.stdout);
      assert.ok(reports.lockedName.findings.some(f => f.ruleId === 'OPERATION_ID_CHANGED' && f.severity === 'REVIEW'));
      assert.equal(reports.lockedName.summary.counts.BREAKING, 0);
      assert.equal(reports.lockedName.naming.adoptedAfter['GET /items'].operation, 'listItems');
      assert.deepEqual(await capture(), before);
      ok(await invoke(['apply', ...selected]));
      await verifyGeneratedUsage(root, 'e17-usage.ts.txt');
      assert.deepEqual(await call(), ['fixture']);
      const adopted = await capture(['.nds-api/baseline']);
      const preview = async () => {
        const prepared = await prepareRegeneration(root, validateRootConfig(config, root), ['orders']);
        try {
          return prepared.reports[0];
        } finally {
          await rm(prepared.stageRoot, { recursive: true, force: true });
        }
      };
      config.sources[0].include = { operationIds: ['nextItems'] };
      await writeConfig();
      reports.include = await preview();
      assert.ok(reports.include.findings.some(f => f.ruleId === 'CLIENT_EXPORT_REMOVED' && f.severity === 'BREAKING'));
      assert.ok(!reports.include.findings.some(f => f.ruleId === 'OPERATION_REMOVED'));
      assert.equal(reports.include.analysis.api, 'not-applicable');
      ok(await invoke(['generate', ...selected, '--preview']));
      ok(await invoke(['generate', ...selected]));
      await verifyGeneratedUsage(root, 'e17-usage.ts.txt');
      assert.deepEqual(await call(), ['fixture']);
      const prettierRoot = path.join(repository, 'node_modules/prettier');
      const prettier = JSON.parse(await readFile(path.join(prettierRoot, 'package.json'), 'utf8'));
      await symlink(
        prettierRoot,
        path.join(root, 'node_modules/prettier'),
        process.platform === 'win32' ? 'junction' : 'dir'
      );
      await writeFile(
        path.join(root, 'package.json'),
        JSON.stringify({ type: 'module', devDependencies: { prettier: prettier.version } })
      );
      await writeFile(
        path.join(root, '.prettierrc.json'),
        JSON.stringify({ semi: false, singleQuote: false, tabWidth: 4 })
      );
      config.formatting.engine = 'prettier';
      await writeConfig();
      reports.formatter = await preview();
      assert.ok(reports.formatter.findings.some(f => f.ruleId === 'GENERATION_ENVIRONMENT_CHANGED'));
      // Existing conservative L4 classification does not infer FORMAT_ONLY from a tool switch.
      assert.equal(reports.formatter.codePreview.classification, 'CODE_REVIEW');
      assert.equal(reports.formatter.summary.counts.BREAKING, 0);
      ok(await invoke(['generate', ...selected]));
      await verifyGeneratedUsage(root, 'e17-usage.ts.txt');
      assert.deepEqual(await call(), ['fixture']);
      config.sources[0].operationPolicy = { 'GET /items': { responseType: 'blob' } };
      await writeConfig();
      reports.policy = await preview();
      assert.equal(reports.policy.analysis.api, 'not-applicable');
      assert.ok(reports.policy.findings.some(f => f.ruleId === 'GENERATION_ENVIRONMENT_CHANGED'));
      assert.ok(reports.policy.findings.some(f => f.scope === 'client' && f.severity === 'BREAKING'));
      assert.equal(reports.policy.hostImpact.counts.incompatible, 1);
      const oldHost = await readFile(path.join(root, 'src/app.ts'), 'utf8');
      ok(await invoke(['generate', ...selected]));
      assert.equal(await readFile(path.join(root, 'src/app.ts'), 'utf8'), oldHost);
      await writeFile(
        path.join(root, 'src/app.ts'),
        "import {api} from './api';\nconst items: Blob = await api.orders.default.listItems();\n"
      );
      await verifyGeneratedUsage(root, 'e17-policy-usage.ts.txt');
      assert.deepEqual(await call(), { blob: '["fixture"]' });
      assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
      await writeFile(path.join(root, 'orders.json'), 'not valid current input');
      ok(await invoke(['generate', ...selected, '--preview']));
      assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
      const profiles = Object.values((await json('src/api/nds-api.manifest.json')).profiles);
      return {
        reports,
        requests,
        formatter: { name: 'prettier', version: prettier.version },
        profiles,
        baselinePreserved: true,
        hostEditsExplicit: true
      };
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  });
}
