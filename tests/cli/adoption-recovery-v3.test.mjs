import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliFixture, schema, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
const child = fileURLToPath(new URL('../fixtures/cli/workflow/adoption-crash-v3.mjs', import.meta.url));
const observedPaths = ['src/api', '.nds-api/baseline', '.nds-api/reports', '.nds-api/candidates'];
const ok = result => assert.equal(result.code, 0, result.stderr);
function crash(root, point) {
  return new Promise((resolve, reject) => {
    const process = spawn(globalThis.process.execPath, [child, root, point], {
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 60000
    });
    let message = '';
    process.stderr.on('data', chunk => (message += chunk));
    process.once('error', reject);
    process.once('exit', (code, signal) =>
      signal === 'SIGKILL' ? resolve() : reject(new Error(message || `Crash fixture exited ${code}/${signal}`))
    );
  });
}
async function pendingBatch({ root, invoke }) {
  ok(await invoke(['pull']));
  ok(await invoke(['apply']));
  const changed = schema();
  changed.paths['/next'] = structuredClone(changed.paths['/items']);
  changed.paths['/next'].get.operationId = 'nextItems';
  for (const id of ['orders', 'reports']) await writeFile(path.join(root, id + '.json'), JSON.stringify(changed));
  ok(await invoke(['pull']));
}

test(
  'real two-source Orval adoption recovers code/reports/baselines/candidates as one batch after process death',
  {
    skip: process.platform === 'win32' ? 'POSIX SIGKILL acceptance; Windows remains unverified' : false
  },
  async t => {
    for (const point of [
      'PREPARED',
      'INSTALLED:src/api/orders/orders.ts',
      'INSTALLED:.nds-api/baseline/orders/openapi.json',
      'COMMITTED'
    ])
      await t.test(point, async () =>
        cliFixture(async fixture => {
          const { root, invoke, json, capture } = fixture;
          await pendingBatch(fixture);
          const before = await capture(observedPaths);
          await crash(root, point);
          const expected = { ...before };
          if (point === 'COMMITTED') {
            const plan = await json('test-next-hashes.json');
            for (const write of plan.writes) {
              if (write.hash === null) delete expected[write.path];
              else expected[write.path] = write.hash;
            }
            for (const file of plan.cleanup) delete expected[file];
          }
          const recovered = await invoke(['init']);
          ok(recovered);
          assert.match(
            recovered.stderr,
            point === 'COMMITTED' ? /recovery: apply .* committed/u : /recovery: apply .* rolled-back/u
          );
          assert.deepEqual(await capture(observedPaths), expected);
          assert.deepEqual(
            (await readdir(path.join(root, '.nds-api/transactions'))).filter(file => file.endsWith('.json')),
            []
          );
          ok(await invoke(['init']));
          assert.deepEqual(await capture(observedPaths), expected);
        })
      );
  }
);

test(
  'real interrupted adoption preserves unknown host edits and all recovery evidence',
  {
    skip: process.platform === 'win32' ? 'POSIX SIGKILL acceptance; Windows remains unverified' : false
  },
  async () =>
    cliFixture(async fixture => {
      const { root, invoke, capture } = fixture;
      await pendingBatch(fixture);
      await crash(root, 'INSTALLED:src/api/orders/orders.ts');
      await writeFile(path.join(root, 'src/api/orders/orders.ts'), '// host edit after crash\n');
      const before = await capture(observedPaths);
      const result = await invoke(['init']);
      assert.equal(result.code, 1);
      assert.equal(diagnostic(result).code, 'CLI_TRANSACTION_UNKNOWN');
      assert.deepEqual(await capture(observedPaths), before);
      assert.equal(
        (await readdir(path.join(root, '.nds-api/transactions'))).filter(file => file.endsWith('.json')).length,
        1
      );
    })
);
