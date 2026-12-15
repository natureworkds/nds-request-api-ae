import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cliFixture } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { operationIdSpec } from '../fixtures/cli/generation/operation-id-source-v3.mjs';
import { operations } from '../../ae/src/cli/model/api-model.js';
import { readNameLock } from '../../ae/src/cli/snapshots/name-lock.js';
const execute = promisify(execFile),
  repository = fileURLToPath(new URL('../../', import.meta.url));
const selected = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);

test('real CLI/Orval: missing IDs across groups and shared path refs keep accurate calls/types/errors and adopted public names', async () =>
  cliFixture(async ({ root, config, writeConfig, invoke, json, capture }) => {
    config.sources[0].grouping = { by: 'path' };
    await writeConfig();
    const input = operationIdSpec();
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(input));
    ok(await invoke(['pull', ...selected]));
    const candidateReport = await json('.nds-api/candidates/orders/changes.json');
    assert.equal(candidateReport.operationIdDerivations.length, 4);
    assert.equal(
      candidateReport.operationIdDerivations.find(item => item.operationKey === 'GET /reports/{id}').location.pointer,
      '/components/pathItems/Shared/get'
    );
    assert.ok(candidateReport.analysis.issues.some(issue => issue.code === 'OPERATION_ID_DERIVED'));
    const suggestions = await json('.nds-api/suggested/orders/nds-api.aliases.suggested.json');
    assert.equal(suggestions.issues.filter(issue => issue.code === 'OPERATION_ID_DERIVED').length, 4);
    ok(await invoke(['apply', ...selected]));
    const baseline = await json('.nds-api/baseline/orders/openapi.json');
    assert.equal(new Set(operations(baseline, 'orders').map(item => item.operation.operationId)).size, 4);
    const before = await capture();
    ok(await invoke(['generate', ...selected, '--preview']));
    assert.deepEqual(await capture(), before);
    ok(await invoke(['generate', ...selected]));
    assert.deepEqual(await capture(), before);
    const use = await readFile(path.join(repository, 'tests/fixtures/cli/usage/operation-id-usage.ts.txt'), 'utf8');
    await writeFile(path.join(root, 'usage.ts'), use);
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
          lib: ['ES2022', 'DOM', 'DOM.Iterable']
        },
        include: ['src/**/*.ts', 'usage.ts']
      })
    );
    const typecheck = () =>
      execute(process.execPath, [path.join(repository, 'node_modules/typescript/bin/tsc'), '-p', root], {
        cwd: root
      }).catch(error => {
        throw new Error(error.stdout || error.message);
      });
    await typecheck();
    const requests = [];
    const server = http.createServer((req, res) => {
      requests.push(req.url);
      res.setHeader('Content-Type', 'application/json');
      if (req.url.endsWith('/missing')) {
        res.writeHead(404);
        res.end('{"message":"missing item"}');
      } else res.end('{"code":0,"data":[{"id":"one"}]}');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const probe = async expectedId => {
      await writeFile(
        path.join(root, 'probe.mjs'),
        `import assert from 'node:assert/strict';
globalThis.window={location:new URL(${JSON.stringify(base)})};
const {createNdsAPI}=await import('quasar-app-extension-nds-request-api');
const {createGeneratedApi}=await import('./src/api/factory.ts');
const instance=await createNdsAPI({origins:[{tag:'backend',baseURL:${JSON.stringify(base)},auth:'none'}]});
try { const api=createGeneratedApi(instance).orders;
assert.equal(api.orders.getPage.$meta.operationId,${JSON.stringify(expectedId)});
assert.equal(api.orders.getPage.$meta.operation,'getPage');
assert.equal((await api.orders.getPage()).data[0].id,'one');
const full=await api.reports.getById('two',{withResponse:true});
assert.equal(full.status,200);assert.equal(full.body,full.data);
await assert.rejects(api.orders.getById('missing'),error=>api.orders.getById.isError(error,404)&&error.response.body.message==='missing item');
}finally{instance.destroy();}
`
      );
      await execute(
        process.execPath,
        ['--import', pathToFileURL(path.join(repository, 'node_modules/tsx/dist/loader.mjs')).href, 'probe.mjs'],
        { cwd: root, timeout: 15000 }
      );
    };
    try {
      await probe('getOrdersPage');
      input.paths['/orders/page'].get.operationId = 'backendList';
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(input));
      ok(await invoke(['pull', ...selected]));
      ok(await invoke(['diff', ...selected, '--code']));
      ok(await invoke(['apply', ...selected]));
      await typecheck();
      await probe('backendList');
      const names = await json('.nds-api/baseline/orders/names.json');
      assert.equal(readNameLock(names, 'orders')['GET /orders/page'].operation, 'getPage');
      assert.deepEqual(requests, [
        '/orders/page',
        '/reports/two',
        '/orders/missing',
        '/orders/page',
        '/reports/two',
        '/orders/missing'
      ]);
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }));
