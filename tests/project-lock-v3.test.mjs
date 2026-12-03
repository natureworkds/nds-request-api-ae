import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile, mkdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { acquireProjectLock } from '../ae/src/cli/project-lock.js';
const fixture = fileURLToPath(new URL('./fixtures/project-lock-child.mjs', import.meta.url));

function child(root, mode, count) {
  const process = spawn(globalThis.process.execPath, [fixture, root, mode, String(count)], {
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  process.stderr.on('data', chunk => (output += chunk));
  const done = new Promise((resolve, reject) => {
    process.once('error', reject);
    process.once('exit', (code, signal) =>
      code === 0 || signal === 'SIGKILL' ? resolve({ code, signal }) : reject(new Error(output || `exit ${code}`))
    );
  });
  return { process, done };
}

test('separate processes serialize critical writes without reclaiming a paused live owner', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds lock '));
  try {
    const workers = await Promise.allSettled(Array.from({ length: 4 }, () => child(root, 'work', 8).done));
    for (const worker of workers) if (worker.status === 'rejected') throw worker.reason;
    const lines = (await readFile(path.join(root, 'critical.log'), 'utf8')).trim().split('\n');
    assert.equal(lines.length, 64);
    for (let index = 0; index < lines.length; index += 2)
      assert.equal(lines[index].replace('enter ', 'exit '), lines[index + 1]);
    const owner = await acquireProjectLock(root);
    try {
      await assert.rejects(
        acquireProjectLock(root, { timeoutMs: 30 }),
        error => error.diagnostic?.code === 'CLI_LOCK_TIMEOUT'
      );
      await owner.assertHeld();
      await owner.acquireSources(['reports', 'orders']);
    } finally {
      await owner.release();
    }
    assert.equal(
      (await readdir(path.join(root, '.nds-api/transactions/locks'))).filter(
        name => name.endsWith('.json') || name.endsWith('.lock')
      ).length,
      0
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a killed owner can be recovered without a lease or manual forced unlock', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds lock crash '));
  const held = child(root, 'hold', 1);
  try {
    await new Promise((resolve, reject) => {
      held.process.stdout.on('data', chunk => {
        if (String(chunk).includes('LOCK_READY')) resolve();
      });
      held.done.then(() => reject(new Error('Fixture exited before lock hold')), reject);
    });
    held.process.kill('SIGKILL');
    await held.done;
    const next = await acquireProjectLock(root, { timeoutMs: 1000 });
    try {
      await next.acquireSources(['orders']);
      await next.assertHeld();
    } finally {
      await next.release();
    }
    assert.equal(
      (await readdir(path.join(root, '.nds-api/transactions/locks'))).filter(
        name => name.endsWith('.json') || name.endsWith('.lock')
      ).length,
      0
    );
  } finally {
    held.process.kill('SIGKILL');
    await rm(root, { recursive: true, force: true });
  }
});

test('cancelling a waiting process removes only its own ticket and preserves the live owner', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds lock cancel '));
  const owner = await acquireProjectLock(root);
  try {
    const controller = new AbortController();
    const pending = acquireProjectLock(root, { signal: controller.signal });
    const timer = setTimeout(() => controller.abort(), 20);
    try {
      await assert.rejects(pending, error => error.diagnostic?.code === 'CLI_LOCK_ABORTED');
    } finally {
      clearTimeout(timer);
    }
    await owner.assertHeld();
    assert.equal((await readdir(path.join(root, '.nds-api/transactions/locks'))).length, 1);
  } finally {
    await owner.release();
    await rm(root, { recursive: true, force: true });
  }
});

test('unknown owner records and symlinked lock paths are preserved and block admission', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds lock unknown '));
  try {
    const directory = path.join(root, '.nds-api/transactions/locks');
    await mkdir(directory, { recursive: true });
    const id = `${process.pid}-${randomUUID()}`;
    const foreign = {
      lockVersion: 1,
      kind: 'project',
      id,
      pid: process.pid,
      host: 'unrecognized-host',
      phase: 'holding',
      ticket: 1,
      sourceId: '',
      projectOwner: id
    };
    const file = path.join(directory, `project-${id}.json`);
    const bytes = JSON.stringify(foreign);
    await writeFile(file, bytes);
    await assert.rejects(acquireProjectLock(root), error => error.diagnostic?.code === 'CLI_LOCK_UNKNOWN');
    assert.equal(await readFile(file, 'utf8'), bytes);
    await rm(path.join(root, '.nds-api'), { recursive: true });
    const elsewhere = await mkdtemp(path.join(tmpdir(), 'nds elsewhere '));
    try {
      await symlink(elsewhere, path.join(root, '.nds-api'));
      await assert.rejects(acquireProjectLock(root), error => error.diagnostic?.code === 'CLI_PATH_UNSAFE');
      assert.deepEqual(await readdir(elsewhere), []);
    } finally {
      await rm(elsewhere, { recursive: true, force: true });
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
