import { mkdir, readdir, unlink } from 'node:fs/promises';
import { hostname, platform, arch } from 'node:os';
import { randomUUID } from 'node:crypto';
import { CliError, fail, isRecord, isLiteral } from './diagnostics.js';
import { retryLockIO } from './project-lock-io.js';
import { projectPath, readJSONFile, atomicJSON, createJSONFile, sha256, hasCode } from './local-files.js';

/** @typedef {{lockVersion:1,kind:'project'|'source',id:string,pid:number,host:string,phase:'choosing'|'waiting'|'holding',ticket:number,sourceId:string,projectOwner:string}} LockRecord */
const directory = '.nds-api/transactions/locks';
const host = sha256(`${hostname()}\n${platform()}\n${arch()}`);
const fields = ['lockVersion', 'kind', 'id', 'pid', 'host', 'phase', 'ticket', 'sourceId', 'projectOwner'];

/** @param {string} root @param {string} relative @param {import('./project-lock-io.js').LockIOOptions} [io]
 * @returns {Promise<LockRecord|null>} */
async function readRecord(root, relative, io) {
  let value;
  try {
    value = await retryLockIO(() => readJSONFile(root, relative, 8192), io);
  } catch (cause) {
    if (cause instanceof CliError && ['CLI_LOCK_ABORTED', 'CLI_LOCK_TIMEOUT'].includes(cause.diagnostic.code))
      throw cause;
    const error = new CliError('CLI_LOCK_UNKNOWN', '锁内容或路径无法可靠识别；保留现场。', {
      stage: 'locking',
      pointer: relative
    });
    error.cause = cause;
    throw error;
  }
  if (value === null) return null;
  if (
    !isRecord(value) ||
    Object.keys(value).some(key => !fields.includes(key)) ||
    value.lockVersion !== 1 ||
    !isLiteral(value.kind, ['project', 'source']) ||
    typeof value.id !== 'string' ||
    !/^\d+-[a-f0-9-]{36}$/u.test(value.id) ||
    !Number.isSafeInteger(value.pid) ||
    Number(value.pid) <= 0 ||
    !value.id.startsWith(`${value.pid}-`) ||
    value.host !== host ||
    !isLiteral(value.phase, ['choosing', 'waiting', 'holding']) ||
    !Number.isSafeInteger(value.ticket) ||
    Number(value.ticket) < 0 ||
    (value.phase !== 'choosing' && !value.ticket) ||
    typeof value.sourceId !== 'string' ||
    typeof value.projectOwner !== 'string'
  )
    fail('CLI_LOCK_UNKNOWN', '锁版本、所有权或平台无法确认；不会按超时强制解锁。', {
      stage: 'locking',
      pointer: relative
    });
  const record = /** @type {LockRecord} */ (value);
  if (
    (record.phase === 'choosing' && record.ticket !== 0) ||
    (record.kind === 'source' &&
      (record.phase !== 'holding' ||
        !/^[a-z][a-z0-9-]*$/u.test(record.sourceId) ||
        !/^\d+-[a-f0-9-]{36}$/u.test(record.projectOwner) ||
        !record.projectOwner.startsWith(`${record.pid}-`)))
  )
    fail('CLI_LOCK_UNKNOWN', '锁阶段或 source 所有权无法确认。', { stage: 'locking', pointer: relative });
  return record;
}
/** Only a definitive dead local PID is ignored; a paused owner never expires.
 * @param {LockRecord} record
 */
function alive(record) {
  try {
    process.kill(record.pid, 0);
    return true;
  } catch (error) {
    if (hasCode(error, 'ESRCH')) return false;
    fail('CLI_LOCK_UNKNOWN', '无法确认锁所属进程是否结束。', { stage: 'locking' });
  }
}
/** @param {string} root @param {import('./project-lock-io.js').LockIOOptions} [io] */
async function participants(root, io) {
  const names = await readdir(await projectPath(root, directory));
  if (names.length > 2048) fail('CLI_LOCK_LIMIT', '锁目录超过安全读取预算；请核查遗留记录。', { stage: 'locking' });
  /** @type {LockRecord[]} */
  const active = [];
  /** @type {string[]} */
  const dead = [];
  for (const name of names.filter(name => name.endsWith('.json')).sort()) {
    const relative = `${directory}/${name}`;
    const record = await readRecord(root, relative, io);
    if (!record) continue;
    if (
      record.kind !== 'project' ||
      name !== `project-${record.id}.json` ||
      record.sourceId !== '' ||
      record.projectOwner !== record.id
    )
      fail('CLI_LOCK_UNKNOWN', '项目锁文件与所有权不匹配。', { stage: 'locking', pointer: relative });
    if (alive(record)) active.push(record);
    else dead.push(relative);
  }
  return { active, dead };
}

/** Local filesystem ticket mutex. Participants use unique, never-reused files,
 * so dead records can be ignored without racing a new owner's lock filename.
 * All waits are bounded; a waiter's deadline never revokes a live owner.
 * @param {string} root @param {{signal?:AbortSignal,timeoutMs?:number}} [options]
 */
export async function acquireProjectLock(root, options = {}) {
  const timeout = options.timeoutMs ?? 30000;
  if (options.signal?.aborted) fail('CLI_LOCK_ABORTED', '锁等待已取消。', { stage: 'locking' });
  if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > 2147483647)
    fail('CLI_LOCK_INVALID', '锁等待预算必须是有效正整数。', { stage: 'locking' });
  const deadline = performance.now() + timeout;
  const io = { deadline, ...(options.signal ? { signal: options.signal } : {}) };
  /** @param {()=>Promise<void>} operation */
  const publish = operation => retryLockIO(operation, io);
  await mkdir(await projectPath(root, directory), { recursive: true });
  const id = `${process.pid}-${randomUUID()}`;
  const relative = `${directory}/project-${id}.json`;
  /** @type {LockRecord} */
  const mine = {
    lockVersion: 1,
    kind: 'project',
    id,
    pid: process.pid,
    host,
    phase: 'choosing',
    ticket: 0,
    sourceId: '',
    projectOwner: id
  };
  /** @type {Map<string,string>} */
  const sourceLocks = new Map();
  let released = false;
  /** @param {string} relativePath @param {string} ownerId */
  async function removeOwned(relativePath, ownerId) {
    await retryLockIO(async () => {
      const current = await readRecord(root, relativePath);
      if (current === null) return;
      if (current.id !== ownerId)
        fail('CLI_LOCK_UNKNOWN', '锁所有权已经改变；保留新内容。', { stage: 'locking', pointer: relativePath });
      await unlink(await projectPath(root, relativePath));
    });
  }
  try {
    await publish(() => createJSONFile(root, relative, mine));
    const initial = await participants(root, io);
    mine.ticket = Math.max(0, ...initial.active.map(record => record.ticket)) + 1;
    if (!Number.isSafeInteger(mine.ticket)) fail('CLI_LOCK_LIMIT', '锁票号超过安全整数范围。', { stage: 'locking' });
    mine.phase = 'waiting';
    await atomicJSON(root, relative, mine, undefined, publish);
    let snapshot;
    for (;;) {
      if (options.signal?.aborted) fail('CLI_LOCK_ABORTED', '锁等待已取消。', { stage: 'locking' });
      snapshot = await participants(root, io);
      const blocked = snapshot.active.some(
        record =>
          record.id !== id &&
          (record.phase === 'choosing' ||
            record.ticket < mine.ticket ||
            (record.ticket === mine.ticket && record.id < id))
      );
      if (!blocked) break;
      if (performance.now() >= deadline)
        fail('CLI_LOCK_TIMEOUT', '其他命令仍持有项目锁；本命令未抢占或修改其状态。', { stage: 'locking' });
      await new Promise(resolve => setTimeout(resolve, Math.min(20, Math.max(1, deadline - performance.now()))));
    }
    mine.phase = 'holding';
    await atomicJSON(root, relative, mine, undefined, publish);
    for (const stale of snapshot?.dead ?? [])
      await unlink(await projectPath(root, stale)).catch(error => {
        if (!hasCode(error, 'ENOENT')) throw error;
      });
    async function assertHeld() {
      if (released) fail('CLI_LOCK_LOST', '本命令已释放项目锁。', { stage: 'locking' });
      const current = await readRecord(root, relative);
      if (!current || current.id !== id || current.phase !== 'holding' || current.ticket !== mine.ticket)
        fail('CLI_LOCK_LOST', '项目锁已改变，停止正式写入。', { stage: 'locking' });
    }
    /** @param {readonly string[]} ids */
    async function acquireSources(ids) {
      await assertHeld();
      const names = await readdir(await projectPath(root, directory));
      for (const name of names.filter(name => name.endsWith('.lock'))) {
        const file = `${directory}/${name}`;
        const record = await readRecord(root, file);
        if (!record) continue;
        if (record.kind !== 'source' || name !== `source-${record.sourceId}.lock`)
          fail('CLI_LOCK_UNKNOWN', 'source 锁格式无法确认。', { stage: 'locking', pointer: file });
        if (sourceLocks.get(record.sourceId) === record.id) continue;
        if (alive(record))
          fail('CLI_LOCK_UNKNOWN', '发现未随当前项目锁收敛的活跃 source 锁。', { stage: 'locking', pointer: file });
        await unlink(await projectPath(root, file));
      }
      for (const sourceId of [...new Set(ids)].sort()) {
        if (!/^[a-z][a-z0-9-]*$/u.test(sourceId)) fail('CLI_LOCK_INVALID', 'source 锁 ID 无效。', { stage: 'locking' });
        if (sourceLocks.has(sourceId)) continue;
        const sourceIdToken = `${process.pid}-${randomUUID()}`;
        const file = `${directory}/source-${sourceId}.lock`;
        await createJSONFile(root, file, { ...mine, id: sourceIdToken, kind: 'source', sourceId, projectOwner: id });
        sourceLocks.set(sourceId, sourceIdToken);
      }
    }
    await acquireSources([]);
    return {
      assertHeld,
      acquireSources,
      async release() {
        if (released) return;
        for (const [sourceId, owner] of [...sourceLocks].reverse())
          await removeOwned(`${directory}/source-${sourceId}.lock`, owner);
        await removeOwned(relative, id);
        released = true;
      }
    };
  } catch (error) {
    await removeOwned(relative, id);
    throw error;
  }
}
