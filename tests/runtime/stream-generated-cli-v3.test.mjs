import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cliFixture } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { streamSpec } from '../fixtures/runtime/stream-generated-v3.mjs';
import { withSse } from '../fixtures/runtime/sse-runtime-v3.mjs';
const select = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);

test('formal CLI pull/apply/diff/generate preserves baseline, compares stream ABI and reports actual host breakage', () =>
  withSse(async f =>
    cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
      config.sources.splice(1);
      config.sources[0].grouping = { by: 'tag' };
      await writeConfig();
      const spec = streamSpec();
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(spec));
      ok(await invoke(['pull', ...select]));
      ok(await invoke(['apply', ...select]));
      const adopted = await capture();
      const client = await readFile(path.join(root, 'src/api/orders/orders.ts'), 'utf8');
      assert.ok(client.includes('bindStreamOperation'));
      assert.ok(!client.includes('must-not-contact.invalid'));
      const { createGeneratedApi } = await import(pathToFileURL(path.join(root, 'src/api/factory.ts')).href);
      const { instance } = await f.create({
        origins: [{ tag: 'backend', baseURL: f.baseURL + '/runtime', auth: 'none' }]
      });
      const events = createGeneratedApi(instance).orders.events.watch;
      const stream = events.stream('topic', { filter: { name: 'old' } }, { 'X-Trace': 'first' }, { reconnect: false });
      const it = stream[Symbol.asyncIterator](),
        first = it.next();
      await stream.connect();
      f.responses.at(-1).write('data: first\n\n');
      assert.equal((await first).value.data, 'first');
      stream.close();
      ok(await invoke(['generate', ...select]));
      assert.deepEqual(await capture(), adopted);
      await writeFile(
        path.join(root, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            noEmit: true,
            strict: true,
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            skipLibCheck: true,
            types: []
          },
          include: ['src/**/*.ts', 'usage.ts']
        })
      );
      await writeFile(
        path.join(root, 'usage.ts'),
        "import {api} from './src/api';\napi.orders.events.watch.stream('topic',{filter:{name:'old'}},{'X-Trace':'trace'},{reconnect:false});\n"
      );
      spec.paths['/events/{topic}'].get.parameters.push({
        name: 'since',
        in: 'query',
        required: true,
        schema: { type: 'integer' }
      });
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(spec));
      ok(await invoke(['pull', ...select]));
      const reviewed = await capture(['.nds-api/baseline', '.nds-api/candidates', 'src/api']);
      const diff = await invoke(['diff', ...select, '--code', '--format=json']);
      ok(diff);
      const report = JSON.parse(diff.stdout);
      assert.equal(report.clientComparison.status, 'complete', JSON.stringify(report.analysis.issues));
      assert.ok(
        report.findings.some(
          f => f.scope === 'client' && f.ruleId === 'CLIENT_INPUT_REQUIRED' && f.severity === 'BREAKING'
        )
      );
      assert.ok(report.findings.some(finding => finding.severity === 'BREAKING'));
      assert.ok(report.hostImpact.counts.incompatible >= 1);
      assert.deepEqual(await capture(['.nds-api/baseline', '.nds-api/candidates', 'src/api']), reviewed);
      const apply = await invoke(['apply', ...select]);
      ok(apply); // Host incompatibility is advisory.
      assert.notDeepEqual(await capture(), adopted);
      const finalBaseline = await capture(['.nds-api/baseline']);
      ok(await invoke(['generate', ...select]));
      assert.deepEqual(await capture(['.nds-api/baseline']), finalBaseline);
      assert.equal(f.requests.length, 1);
      assert.ok(f.requests[0].path.startsWith('/runtime/events/topic'));
    })
  ));
