import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, readdir, unlink, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';

const host = await realpath(process.argv[2]);
const rounds = Number(process.argv[3] ?? 32);
assert.ok(Number.isInteger(rounds) && rounds > 0 && rounds <= 100);
const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'), [
  'src/cli/project-lock.js',
  'src/cli/project-lock-io.js',
  'src/cli/local-files.js'
]);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(host + path.sep));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), expected);
const base = await mkdtemp(path.resolve('.workbuddy/installed-lock-'));
console.log(base);
const moduleUrl = pathToFileURL(path.join(installed, 'src/cli/project-lock.js')).href;
const { acquireProjectLock } = await import(moduleUrl);
const worker = path.join(base, 'worker.mjs');
await writeFile(
  worker,
  (await readFile('tests/fixtures/project-lock-child.mjs', 'utf8')).replace(
    '../../ae/src/cli/project-lock.js',
    moduleUrl
  )
);
const record = {
  date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date()),
  candidate: archive.version,
  archiveSha256: archive.sha256,
  rounds: [],
  completed: false
};
function start(root, mode, count = 8) {
  const child = spawn(process.execPath, [worker, root, mode, String(count)], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', chunk => (stderr += chunk));
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code, signal, stderr }));
  });
  return { child, done };
}
try {
  for (let round = 1; round <= rounds; round++) {
    const root = path.join(base, 'round-' + round);
    await mkdir(root);
    const workers = await Promise.all(Array.from({ length: 4 }, () => start(root, 'work').done));
    assert.ok(
      workers.every(result => result.code === 0),
      JSON.stringify(workers)
    );
    const lines = (await readFile(path.join(root, 'critical.log'), 'utf8')).trim().split('\n');
    assert.equal(lines.length, 64);
    for (let i = 0; i < lines.length; i += 2) assert.equal(lines[i].replace('enter ', 'exit '), lines[i + 1]);
    assert.deepEqual(await readdir(path.join(root, '.nds-api/transactions/locks')), []);
    record.rounds.push({ round, workers: 4, acquisitions: 32, pairedCriticalSections: true, locksReleased: true });
  }
  const root = path.join(base, 'ownership');
  await mkdir(root);
  const owner = await acquireProjectLock(root);
  try {
    await assert.rejects(
      acquireProjectLock(root, { timeoutMs: 30 }),
      error => error.diagnostic?.code === 'CLI_LOCK_TIMEOUT'
    );
    const controller = new AbortController();
    const pending = acquireProjectLock(root, { signal: controller.signal });
    const timer = setTimeout(() => controller.abort(), 20);
    try {
      await assert.rejects(pending, error => error.diagnostic?.code === 'CLI_LOCK_ABORTED');
    } finally {
      clearTimeout(timer);
    }
    await owner.assertHeld();
    const foreign = path.join(root, '.nds-api/transactions/locks', `project-${process.pid}-${randomUUID()}.json`);
    const bytes = '{invalid-lock';
    await writeFile(foreign, bytes);
    await assert.rejects(acquireProjectLock(root), error => error.diagnostic?.code === 'CLI_LOCK_UNKNOWN');
    assert.equal(await readFile(foreign, 'utf8'), bytes);
    await unlink(foreign);
    await owner.assertHeld();
    assert.equal((await readdir(path.join(root, '.nds-api/transactions/locks'))).length, 1);
    record.ownership = { liveOwnerPreserved: true, timeout: true, cancellation: true, malformedRecordPreserved: true };
  } finally {
    await owner.release();
  }
  const held = start(root, 'hold', 1);
  let readyTimer;
  try {
    await Promise.race([
      new Promise(resolve =>
        held.child.stdout.on('data', chunk => {
          if (String(chunk).includes('LOCK_READY')) resolve();
        })
      ),
      held.done.then(result => {
        throw new Error('Holder exited before ready: ' + JSON.stringify(result));
      }),
      new Promise((_, reject) => {
        readyTimer = setTimeout(() => reject(new Error('Holder did not become ready')), 10000);
      })
    ]);
  } finally {
    clearTimeout(readyTimer);
    held.child.kill('SIGKILL');
    await held.done;
  }
  const recovered = await acquireProjectLock(root);
  await recovered.assertHeld();
  await recovered.release();
  assert.deepEqual(await readdir(path.join(root, '.nds-api/transactions/locks')), []);
  record.killedOwnerRecovered = true;
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  archive.version,
  rounds,
  'rounds; exclusive access, timeout, cancellation, unknown bytes and killed-owner recovery passed'
);
