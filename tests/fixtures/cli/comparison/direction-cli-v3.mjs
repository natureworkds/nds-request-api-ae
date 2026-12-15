import assert from 'node:assert/strict';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { cliFixture } from '../workflow/cli-host-v3.mjs';
import { directionSpec, json, ref } from './direction-v3.mjs';
import { verifyGeneratedUsage } from '../usage/generator-integrity-v3.mjs';
import { swaggerFixture } from './e17-swagger-v3.mjs';
const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const execute = promisify(execFile);
const selected = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);
const runner = `import { createNdsAPI } from 'quasar-app-extension-nds-request-api';
import { createGeneratedApi } from '../src/api/factory.ts';
globalThis.window = { location: new URL(process.argv[2]) };
const instance = await createNdsAPI({origins:[{tag:'backend',baseURL:process.argv[2],auth:'none'}]});
try {
  const api = createGeneratedApi(instance).orders.default;
  const input = process.argv[3] === 'after' ? {value:'A',tenant:'fixture'} : {value:'B'};
  const empty = await api.sendInput(input);
  const body = await api.getOutput();
  const full = await api.getOutput({withResponse:true});
  let error;
  try { await api.getOutput({headers:{'X-Fixture-Error':'yes'}}); }
  catch(caught) {
    if (!api.getOutput.isError(caught,400)) throw caught;
    error = {kind:caught.kind,status:caught.response.status,body:caught.response.body};
  }
  process.stdout.write(JSON.stringify({empty:empty === undefined,body,full:{status:full.status,body:full.body,data:full.data},error}));
} finally { instance.destroy(); }
`;
/** Actual CLI, installed formal G bytes, strict generated types, host impact and Node Fetch protocol.
 * Source link is only this B/C-stage harness; this is not tarball/install/templ/browser acceptance.
 */
export async function directionalCliEvidence({ dialect = '3.1.0' } = {}) {
  return cliFixture(async ({ root, config, writeConfig, invoke, capture, json: readJSON }) => {
    config.sources.splice(1);
    config.sources[0].grouping = { by: 'single' };
    await writeConfig();
    const before = directionSpec(dialect === '2.0' ? '3.0.3' : dialect);
    const document = value => (dialect === '2.0' ? swaggerFixture(value) : value);
    before.servers = [{ url: 'https://generation-only.invalid/never-contact' }];
    before.components.schemas.Input = {
      type: 'object',
      required: ['value'],
      properties: { value: { type: 'string', enum: ['A', 'B'] } }
    };
    before.components.schemas.Output = {
      type: 'object',
      required: ['state'],
      properties: { state: { type: 'string', enum: ['A'] } }
    };
    before.components.schemas.Problem = {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } }
    };
    before.paths['/output'].get.responses[400] = { description: 'fixture error', content: json(ref('Problem')) };
    const after = structuredClone(before);
    after.components.schemas.Input.required.push('tenant');
    after.components.schemas.Input.properties.tenant = { type: 'string' };
    after.components.schemas.Input.properties.value.enum = ['A'];
    after.components.schemas.Output.properties.state.enum.push('B');
    after.components.schemas.Problem.required.push('traceId');
    after.components.schemas.Problem.properties.traceId = { type: 'string' };
    let revision = 'before';
    const requests = [];
    const server = http.createServer(async (req, res) => {
      let text = '';
      for await (const chunk of req) text += chunk;
      requests.push({ revision, method: req.method, path: req.url, body: text ? JSON.parse(text) : null });
      if (req.url === '/runtime/input') {
        res.writeHead(204).end();
        return;
      }
      if (req.url !== '/runtime/output') {
        res.writeHead(404).end();
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      if (req.headers['x-fixture-error']) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({ message: 'fixture failure', ...(revision === 'after' ? { traceId: 'trace-fixture' } : {}) })
        );
      } else res.end(JSON.stringify({ state: revision === 'before' ? 'A' : 'B' }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      await mkdir(path.join(root, '.nds-api'), { recursive: true });
      await writeFile(path.join(root, '.nds-api/call.mjs'), runner);
      const call = async () => {
        const output = await execute(
          process.execPath,
          [
            '--import',
            pathToFileURL(path.join(repository, 'node_modules/tsx/dist/loader.mjs')).href,
            path.join(root, '.nds-api/call.mjs'),
            `http://127.0.0.1:${server.address().port}/runtime`,
            revision
          ],
          { cwd: root, timeout: 30000 }
        );
        return JSON.parse(output.stdout);
      };
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(document(before)));
      ok(await invoke(['pull', ...selected]));
      ok(await invoke(['apply', ...selected]));
      const baseline = await capture();
      const initialTypes = await verifyGeneratedUsage(root, 'direction-before-usage.ts.txt', ['body']);
      const initial = await call();
      assert.equal(initial.body.state, 'A');
      await writeFile(
        path.join(root, 'src/app.ts'),
        "import { api } from './api';\napi.orders.default.sendInput({ value: 'B' });\nconst state: 'A' = (await api.orders.default.getOutput()).state;\n"
      );
      await writeFile(
        path.join(root, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            lib: ['ES2022', 'DOM', 'DOM.Iterable'],
            types: []
          },
          include: ['src/**/*.ts']
        })
      );
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(document(after)));
      ok(await invoke(['pull', ...selected]));
      assert.deepEqual(await capture(), baseline);
      const preview = await invoke(['diff', ...selected, '--code', '--format=json']);
      ok(preview);
      const report = JSON.parse(preview.stdout);
      assert.equal(report.summary.conclusion, 'breaking');
      assert.ok(report.findings.some(item => item.direction === 'request' && item.severity === 'BREAKING'));
      assert.ok(
        report.findings.some(item => item.ruleId === 'RESPONSE_DOMAIN_WIDENED' && item.severity === 'BREAKING')
      );
      assert.equal(report.hostImpact.status, 'complete');
      assert.ok(report.findings.some(item => item.generatedSymbols.includes('api.orders.default.sendInput')));
      assert.ok(report.hostImpact.counts.incompatible >= 2);
      assert.deepEqual(await capture(), baseline);
      const detail = await invoke(['diff', ...selected, '--format=markdown']);
      ok(detail);
      assert.match(detail.stdout, /impact:|UPDATE_INPUT:|HANDLE_RESPONSE:/u);
      ok(await invoke(['apply', ...selected]));
      revision = 'after';
      const legacyHost = await readFile(path.join(root, 'src/app.ts'), 'utf8');
      assert.match(legacyHost, /value: 'B'/u); // Adoption reported the incompatibility; it did not rewrite business code.
      await writeFile(
        path.join(root, 'src/app.ts'),
        "import { api } from './api';\napi.orders.default.sendInput({ value: 'A', tenant: 'fixture' });\nconst state: 'A' | 'B' = (await api.orders.default.getOutput()).state;\n"
      );
      const updatedTypes = await verifyGeneratedUsage(root, 'direction-after-usage.ts.txt', ['body', 'full']);
      const updated = await call();
      assert.equal(updated.body.state, 'B');
      assert.equal(updated.full.status, 200);
      assert.deepEqual(updated.full.body, updated.full.data);
      assert.equal(updated.error.status, 400);
      assert.equal(updated.error.body.traceId, 'trace-fixture');
      assert.equal(updated.empty, true);
      assert.equal(requests.length, 8);
      assert.deepEqual(
        requests.filter(item => item.method === 'POST').map(item => item.body),
        [{ value: 'B' }, { value: 'A', tenant: 'fixture' }]
      );
      const adopted = await capture(['.nds-api/baseline']);
      const regeneration = await invoke(['generate', ...selected, '--preview']);
      ok(regeneration);
      assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
      return {
        dialect,
        report,
        initialTypes,
        updatedTypes,
        initial,
        updated,
        requests,
        baselineMeta: await readJSON('.nds-api/baseline/orders/meta.json'),
        generated: await readFile(path.join(root, 'src/api/orders/orders.ts'), 'utf8')
      };
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  });
}
