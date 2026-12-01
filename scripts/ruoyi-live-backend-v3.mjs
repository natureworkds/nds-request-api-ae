import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { openSync, closeSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function startRuoyi(cfg, base) {
  let processHandle, fd, closed, spawnError;
  if (cfg.backendMode === 'spawn') {
    const probe = createServer();
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen(Number(new URL(cfg.baseURL).port || 80), '127.0.0.1', resolve);
    });
    await new Promise(resolve => probe.close(resolve));
    const version = spawnSync(cfg.java, ['-version'], { encoding: 'utf8', windowsHide: true });
    assert.ok(
      !version.error && version.status === 0 && /version "21[."]/u.test(version.stderr + version.stdout),
      'JDK 21 is required'
    );
    fd = openSync(path.join(base, 'ruoyi-backend.private.log'), 'wx', 0o600);
    processHandle = spawn(
      cfg.java,
      [
        '-jar',
        cfg.jar,
        '--spring.profiles.active=dev',
        '--captcha.enable=false',
        '--server.address=127.0.0.1',
        '--server.port=' + new URL(cfg.baseURL).port,
        '--spring.config.additional-location=' + pathToFileURL(cfg.springConfig).href
      ],
      {
        cwd: path.dirname(cfg.jar),
        stdio: ['ignore', fd, fd],
        windowsHide: true
      }
    );
    processHandle.once('error', error => {
      spawnError = error;
    });
    closed = new Promise(resolve => processHandle.once('close', resolve));
  }
  async function stop() {
    if (!processHandle) return; // External service belongs to its owner.
    if (processHandle.exitCode === null && !spawnError) {
      processHandle.kill('SIGTERM');
      let timer;
      await Promise.race([
        closed,
        new Promise(resolve => {
          timer = setTimeout(resolve, 10000);
        })
      ]);
      clearTimeout(timer);
      if (processHandle.exitCode === null) {
        processHandle.kill('SIGKILL');
        await closed;
      }
    }
    if (fd !== undefined) {
      closeSync(fd);
      fd = undefined;
    }
  }
  try {
    for (let i = 0; i < 90; i++) {
      if (spawnError) throw new Error('Cannot spawn configured Java executable');
      if (processHandle && processHandle.exitCode !== null)
        throw new Error('RuoYi exited; inspect private backend log');
      try {
        const r = await fetch(cfg.baseURL + '/v3/api-docs', { signal: AbortSignal.timeout(2000), redirect: 'error' });
        if (r.ok) {
          const doc = await r.json();
          assert.ok(doc.paths && (doc.openapi || doc.swagger));
          return { stop, owned: Boolean(processHandle) };
        }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    throw new Error('RuoYi API docs not ready after 90 attempts');
  } catch (error) {
    await stop();
    throw error;
  }
}
