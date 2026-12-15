import { mkdir, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const nativeFixtureLane = path.join(
  tmpdir(),
  'nds-api-rl30-' + (process.getuid?.() ?? 'user') + '-9560-9561.lock'
);
// Advisory host-wide lease for our own executors; never kill processes or reclaim stale ownership.
export async function acquireNativeFixtureLane(directory = nativeFixtureLane) {
  try {
    await mkdir(directory, { mode: 0o700 });
  } catch (cause) {
    if (cause.code !== 'EEXIST') throw cause;
    const error = new Error('Native fixture lane is occupied; wait for its owner to finish: ' + directory);
    error.code = 'NATIVE_FIXTURE_LANE_BUSY';
    throw error;
  }
  const owner = {
    format: 'nds-api-native-fixture-v1',
    pid: process.pid,
    token: randomUUID(),
    createdAt: new Date().toISOString()
  };
  const file = path.join(directory, 'owner.json');
  await writeFile(file, JSON.stringify(owner) + '\n', { flag: 'wx', mode: 0o600 });
  let released = false;
  return async function release() {
    if (released) return;
    const current = JSON.parse(await readFile(file, 'utf8'));
    if (current.token !== owner.token || current.pid !== owner.pid)
      throw new Error('Native fixture lane owner changed; refusing release');
    await unlink(file);
    await rmdir(directory);
    released = true;
  };
}
