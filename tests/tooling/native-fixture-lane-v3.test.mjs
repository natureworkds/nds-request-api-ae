import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rmdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { acquireNativeFixtureLane } from '../../scripts/verification/browser/native-fixture-lane-v3.mjs';
const moduleUrl = new URL('../../scripts/verification/browser/native-fixture-lane-v3.mjs', import.meta.url).href;
async function child(directory) {
  const script = `import{acquireNativeFixtureLane}from ${JSON.stringify(moduleUrl)};try{const release=await acquireNativeFixtureLane(process.argv[1]);await release();console.log('acquired');}catch(e){console.log(e.code);process.exitCode=9;}`;
  const proc = spawn(process.execPath, ['--input-type=module', '-e', script, directory], {
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let text = '';
  proc.stdout.on('data', chunk => (text += chunk));
  const [code] = await once(proc, 'close');
  return { code, text };
}
test('宿主级夹具租约拒绝并发进程，释放后可接纳且旧release不删除新owner', async () => {
  const base = await mkdtemp('.workbuddy/native-lane-'),
    dir = path.join(base, 'lease');
  const release = await acquireNativeFixtureLane(dir);
  assert.deepEqual(await child(dir), { code: 9, text: 'NATIVE_FIXTURE_LANE_BUSY\n' });
  await release();
  assert.deepEqual(await child(dir), { code: 0, text: 'acquired\n' });
  const next = await acquireNativeFixtureLane(dir);
  await release();
  await assert.rejects(acquireNativeFixtureLane(dir), { code: 'NATIVE_FIXTURE_LANE_BUSY' });
  await next();
});
test('token变化或不完整旧租约不强制回收，不删除他人所有权', async () => {
  const base = await mkdtemp('.workbuddy/native-lane-'),
    dir = path.join(base, 'lease');
  const release = await acquireNativeFixtureLane(dir),
    file = path.join(dir, 'owner.json');
  const original = await readFile(file, 'utf8');
  await writeFile(file, JSON.stringify({ ...JSON.parse(original), token: 'changed' }));
  await assert.rejects(release, /owner changed/);
  await writeFile(file, original);
  await release();
  await mkdir(dir);
  await assert.rejects(acquireNativeFixtureLane(dir), { code: 'NATIVE_FIXTURE_LANE_BUSY' });
  await rmdir(dir);
});
