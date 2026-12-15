import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireProjectLock } from '../../ae/src/cli/transaction/project-lock.js';
import { commitTransaction } from '../../ae/src/cli/transaction/transaction.js';
import { recoverTransactions } from '../../ae/src/cli/transaction/transaction-recovery.js';
import { sha256 } from '../../ae/src/cli/foundation/local-files.js';
import {
  code,
  factory,
  manifest,
  baseline,
  candidate,
  previous,
  setup,
  plan,
  contents
} from '../fixtures/cli/workflow/transaction-v3-plan.mjs';
const fixture = fileURLToPath(new URL('../fixtures/cli/workflow/transaction-v3-child.mjs', import.meta.url));
async function rootFixture() {
  const root = await mkdtemp(path.join(tmpdir(), 'nds transaction '));
  await setup(root);
  return root;
}
function crash(root, point, operation = 'apply') {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fixture, root, point, operation], { stdio: ['ignore', 'ignore', 'pipe'] });
    let message = '';
    child.stderr.on('data', chunk => (message += chunk));
    child.once('error', reject);
    child.once('exit', (code, signal) =>
      signal === 'SIGKILL' || (process.platform === 'win32' && code === 1 && !message)
        ? resolve()
        : reject(new Error(message || `Unexpected fixture exit ${code}`))
    );
  });
}
async function journal(root) {
  const file = (await readdir(path.join(root, '.nds-api/transactions'))).find(file => file.endsWith('.json'));
  assert.ok(file);
  return JSON.parse(await readFile(path.join(root, '.nds-api/transactions', file), 'utf8'));
}

test('apply prepares output/manifest/baseline together and clears candidate only after commit', async () => {
  const root = await rootFixture();
  const lock = await acquireProjectLock(root);
  try {
    await commitTransaction(root, lock, plan());
    for (const file of [code, factory, manifest, baseline]) assert.equal(await contents(root, file), 'new-' + file);
    assert.equal(await contents(root, candidate), null);
    assert.deepEqual(await recoverTransactions(root, lock), []);
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
});

test('process death before writes or in a known mixed state restores the complete old batch', async () => {
  for (const point of ['PREPARED', `INSTALLED:${code}`]) {
    const root = await rootFixture();
    try {
      await crash(root, point);
      const lock = await acquireProjectLock(root);
      try {
        const result = await recoverTransactions(root, lock);
        assert.equal(result[0].result, 'rolled-back');
        for (const [file, value] of Object.entries(previous)) assert.equal(await contents(root, file), value);
        assert.deepEqual(await recoverTransactions(root, lock), []);
      } finally {
        await lock.release();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});

test('all installed new versions finish commit and cleanup even before the commit marker', async () => {
  for (const point of [`INSTALLED:${baseline}`, 'COMMITTED']) {
    const root = await rootFixture();
    try {
      await crash(root, point);
      const lock = await acquireProjectLock(root);
      try {
        const result = await recoverTransactions(root, lock);
        assert.equal(result[0].result, 'committed');
        for (const file of [code, factory, manifest, baseline]) assert.equal(await contents(root, file), 'new-' + file);
        assert.equal(await contents(root, candidate), null);
      } finally {
        await lock.release();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});

test('unknown formal bytes or missing restore material block recovery and preserve evidence', async () => {
  for (const corruption of ['target', 'backup']) {
    const root = await rootFixture();
    try {
      await crash(root, `INSTALLED:${code}`);
      if (corruption === 'target') await writeFile(path.join(root, code), 'manual-edit');
      else {
        const record = await journal(root);
        await rm(path.join(root, record.files.find(entry => entry.path === code).oldFile));
      }
      const lock = await acquireProjectLock(root);
      try {
        await assert.rejects(recoverTransactions(root, lock), error =>
          ['CLI_TRANSACTION_UNKNOWN', 'CLI_FILE_CONFLICT'].includes(error.diagnostic?.code)
        );
        assert.equal(await contents(root, baseline), previous[baseline]);
        assert.equal(await contents(root, candidate), previous[candidate]);
        assert.equal(await contents(root, code), corruption === 'target' ? 'manual-edit' : 'new-' + code);
        await journal(root);
      } finally {
        await lock.release();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});

test('single-source new baseline can complete known old outputs using verified staged versions', async () => {
  const root = await rootFixture();
  try {
    await crash(root, `INSTALLED:${baseline}`);
    await writeFile(path.join(root, code), previous[code]);
    const lock = await acquireProjectLock(root);
    try {
      assert.equal((await recoverTransactions(root, lock))[0].result, 'committed');
      for (const file of [code, factory, manifest, baseline]) assert.equal(await contents(root, file), 'new-' + file);
      assert.equal(await contents(root, candidate), null);
    } finally {
      await lock.release();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a partial multi-source adoption rolls back both sources and their shared output together', async () => {
  const root = await rootFixture();
  const lock = await acquireProjectLock(root);
  const reportsCode = 'src/api/reports/reports.ts',
    reportsBaseline = '.nds-api/baseline/reports/openapi.json',
    reportsCandidate = '.nds-api/candidates/reports/meta.json';
  try {
    const fs = await import('node:fs/promises');
    for (const file of [reportsCode, reportsBaseline, reportsCandidate]) {
      await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), 'old-reports');
    }
    const batch = plan();
    batch.sourceIds.push('reports');
    batch.outputRoots.push('src/api/reports');
    const { sha256 } = await import('../../ae/src/cli/foundation/local-files.js');
    for (const file of [reportsCode, reportsBaseline])
      batch.writes.push({
        path: file,
        role: file === reportsBaseline ? 'baseline' : 'output',
        expectedSha256: sha256('old-reports'),
        content: 'new-reports'
      });
    batch.cleanup.push({ path: reportsCandidate, expectedSha256: sha256('old-reports') });
    await assert.rejects(
      commitTransaction(root, lock, batch, point => {
        if (point === `INSTALLED:${baseline}`) throw new Error('fixture crash boundary');
      }),
      /fixture crash boundary/
    );
    assert.equal((await recoverTransactions(root, lock))[0].result, 'rolled-back');
    for (const [file, value] of Object.entries(previous)) assert.equal(await contents(root, file), value);
    for (const file of [reportsCode, reportsBaseline, reportsCandidate])
      assert.equal(await contents(root, file), 'old-reports');
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
});

test('generate recovery never repairs or updates baseline; changed read-only input blocks it', async () => {
  for (const change of [false, true]) {
    const root = await rootFixture();
    try {
      await crash(root, `INSTALLED:${factory}`, 'generate');
      if (change) await writeFile(path.join(root, baseline), 'manual-baseline');
      const lock = await acquireProjectLock(root);
      try {
        if (change)
          await assert.rejects(
            recoverTransactions(root, lock),
            error => error.diagnostic?.code === 'CLI_INPUT_CHANGED'
          );
        else {
          await recoverTransactions(root, lock);
          for (const file of [code, factory, manifest]) assert.equal(await contents(root, file), previous[file]);
        }
        assert.equal(await contents(root, baseline), change ? 'manual-baseline' : previous[baseline]);
        assert.equal(await contents(root, candidate), previous[candidate]);
      } finally {
        await lock.release();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});

test('unknown targets, stale candidate inputs and unknown journal versions are hard failures', async () => {
  const root = await rootFixture();
  const lock = await acquireProjectLock(root);
  try {
    const unknown = plan();
    unknown.writes.find(entry => entry.path === code).expectedSha256 = null;
    await assert.rejects(
      commitTransaction(root, lock, unknown),
      error => error.diagnostic?.code === 'CLI_FILE_CONFLICT'
    );
    for (const [file, value] of Object.entries(previous)) assert.equal(await contents(root, file), value);
    await writeFile(path.join(root, candidate), 'changed-candidate');
    await assert.rejects(
      commitTransaction(root, lock, plan()),
      error => error.diagnostic?.code === 'CLI_INPUT_CHANGED'
    );
    assert.equal(await contents(root, code), previous[code]);
    await writeFile(path.join(root, '.nds-api/transactions/unknown.json'), '{"batchVersion":99}');
    await assert.rejects(
      recoverTransactions(root, lock),
      error => error.diagnostic?.code === 'CLI_TRANSACTION_UNKNOWN'
    );
    assert.equal(await contents(root, '.nds-api/transactions/unknown.json'), '{"batchVersion":99}');
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
});

test('unchanged planned files stay fenced while other files are installed', async () => {
  const root = await rootFixture();
  const lock = await acquireProjectLock(root);
  const unchanged = 'src/api/orders/unchanged.ts';
  try {
    await writeFile(path.join(root, unchanged), 'stable');
    const next = plan();
    next.writes.push({ path: unchanged, role: 'output', expectedSha256: sha256('stable'), content: 'stable' });
    await assert.rejects(
      commitTransaction(root, lock, next, async point => {
        if (point === 'PREPARED') await writeFile(path.join(root, unchanged), 'host-edit');
      }),
      error => error.diagnostic?.code === 'CLI_INPUT_CHANGED'
    );
    assert.equal(await contents(root, unchanged), 'host-edit');
    for (const [file, content] of Object.entries(previous)) assert.equal(await contents(root, file), content);
    const record = await journal(root);
    assert.equal(record.readOnly[unchanged], sha256('stable'));
  } finally {
    await lock.release();
    await rm(root, { recursive: true, force: true });
  }
});
