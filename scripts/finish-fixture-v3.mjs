import { spawnSync } from 'node:child_process';

/** Stop only an owned fixture. IPC lets it persist final protocol counters on Windows. */
export async function finishFixture(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const closed = new Promise(resolve => child.once('close', resolve));
  let timer;
  if (child.connected) {
    await new Promise(resolve => child.send('finish-rl30', () => resolve()));
    const graceful = await Promise.race([
      closed.then(() => true),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(false), 5000);
      })
    ]);
    clearTimeout(timer);
    if (graceful) return;
  }
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else child.kill('SIGTERM');
  const stopped = await Promise.race([
    closed.then(() => true),
    new Promise(resolve => {
      timer = setTimeout(() => resolve(false), 3000);
    })
  ]);
  clearTimeout(timer);
  if (!stopped) throw new Error('Owned fixture did not exit; evidence must not be marked stopped');
}
