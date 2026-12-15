import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile, mkdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { acquireProjectLock } from '../../ae/src/cli/transaction/project-lock.js';
import { atomicJSON, readJSONFile, retryWin32Fs } from '../../ae/src/cli/foundation/local-files.js';
const fixture = fileURLToPath(new URL('../fixtures/cli/workflow/project-lock-child.mjs', import.meta.url));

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
    await Promise.all(Array.from({ length: 4 }, () => child(root, 'work', 8).done));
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
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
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
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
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
      await symlink(elsewhere, path.join(root, '.nds-api'), process.platform === 'win32' ? 'junction' : 'dir');
      await assert.rejects(acquireProjectLock(root), error => error.diagnostic?.code === 'CLI_PATH_UNSAFE');
      assert.deepEqual(await readdir(elsewhere), []);
    } finally {
      await rm(elsewhere, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

test('atomicJSON and readJSONFile tolerate concurrent reader/writer contention and retryWin32Fs retries transient win32 EPERM', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds atomic win32 '));
  try {
    let attempts = 0;
    const transient = () =>
      retryWin32Fs(async () => {
        attempts += 1;
        if (attempts < 3) throw Object.assign(new Error('transient'), { code: 'EPERM' });
        return 'ok';
      });
    if (process.platform === 'win32') {
      assert.equal(await transient(), 'ok');
      assert.equal(attempts, 3);
    } else {
      await assert.rejects(transient, error => error.code === 'EPERM');
      assert.equal(attempts, 1);
    }
    const target = '.nds-api/state.json';
    await atomicJSON(root, target, { rev: 0 });
    let writing = true;
    const writer = (async () => {
      for (let rev = 1; rev <= 25; rev += 1) await atomicJSON(root, target, { rev });
      writing = false;
    })();
    const reader = (async () => {
      let seen = 0;
      while (writing || seen < 25) {
        const snapshot = await readJSONFile(root, target);
        if (snapshot !== null) {
          assert.equal(typeof snapshot.rev, 'number');
          seen = Math.max(seen, snapshot.rev);
        }
      }
      return seen;
    })();
    const [, seen] = await Promise.all([writer, reader]);
    assert.equal(seen, 25);
    assert.deepEqual(await readJSONFile(root, target), { rev: 25 });
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});
