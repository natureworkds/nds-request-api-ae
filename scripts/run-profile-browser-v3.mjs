import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import path from 'node:path';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profileFile = path.resolve(process.argv[2]),
  driverFile = path.resolve(process.argv[3]);
const session = process.argv[4];
assert.match(session, /^[a-z0-9-]+$/u);
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
assert.ok(driverFile.startsWith(path.join(root, 'tests/fixtures') + path.sep));
const driver = await readFile(driverFile, 'utf8');
const cli = path.join(
  process.env.CODEX_HOME ?? path.join(process.env.HOME, '.codex'),
  'skills/playwright/scripts/playwright_cli.sh'
);
const execute = promisify(execFile),
  env = { ...process.env, npm_config_offline: 'true' };
const server = spawn(process.execPath, [path.join(root, 'scripts/serve-entry-runtime-v3.mjs'), profileFile], {
  cwd: root,
  env,
  stdio: ['ignore', 'pipe', 'pipe']
});
let stderr = '';
server.stderr.on('data', chunk => {
  stderr += chunk;
});
const stopped = new Promise(resolve => server.once('close', resolve));
const ready = new Promise((resolve, reject) => {
  server.stdout.once('data', resolve);
  server.once('error', reject);
  server.once('exit', code => {
    if (code) reject(new Error('Fixture start failed: ' + stderr));
  });
});
const call = async (args, timeout = 30000) =>
  execute(cli, ['-s=' + session, ...args], {
    cwd: base,
    env,
    timeout,
    maxBuffer: (profile.heapSnapshots ? 128 : 8) * 1024 * 1024
  });
let opened = false;
try {
  await ready;
  await call(['open', 'http://127.0.0.1:9560', '--browser', 'chrome']);
  opened = true;
  const snapshot = await call(['snapshot']);
  await writeFile(path.join(base, 'snapshot.cli.txt'), snapshot.stdout);
  assert.ok(snapshot.stdout.includes('ready'));
  console.log(snapshot.stdout.trim());
  console.log('Running ' + path.basename(driverFile));
  let run;
  try {
    run = await call(['run-code', driver], 180000);
  } catch (error) {
    await writeFile(path.join(base, 'browser-run.cli.txt'), (error.stdout ?? '') + (error.stderr ?? ''));
    throw new Error('Browser driver failed; details saved in ignored output. Code: ' + error.code);
  }
  if (profile.heapSnapshots) {
    const match = /### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(run.stdout);
    assert.ok(match, 'Heap driver returned no result');
    const data = JSON.parse(match[1]);
    assert.equal(data.snapshots.length, 3);
    const names = ['warm', 'repeated', 'inspector-cleared'];
    for (const [index, snapshot] of data.snapshots.entries()) {
      assert.equal(snapshot.name, names[index]);
      assert.equal(typeof snapshot.content, 'string');
      const bytes = Buffer.byteLength(snapshot.content);
      await writeFile(path.join(base, snapshot.name + '.heapsnapshot'), snapshot.content);
      Object.assign(data.captures[index], {
        bytes,
        sha256: createHash('sha256').update(snapshot.content).digest('hex')
      });
    }
    delete data.snapshots;
    run.stdout = run.stdout.replace(match[1], () => JSON.stringify(data));
  }
  await writeFile(path.join(base, 'browser-run.cli.txt'), run.stdout + run.stderr);
  const log = await call(['console']);
  await writeFile(path.join(base, 'console.cli.txt'), log.stdout + log.stderr);
  assert.ok(!run.stdout.includes('### Error'), run.stdout.slice(0, 2000));
  await writeFile(
    path.join(base, 'browser-invocation.json'),
    JSON.stringify(
      {
        node: process.version,
        profileFile: path.relative(root, profileFile),
        driverFile: path.relative(root, driverFile),
        driverSha256: createHash('sha256').update(driver).digest('hex'),
        processLocalOffline: true,
        resultSaved: true
      },
      null,
      2
    ) + '\n'
  );
  console.log('Browser result saved');
} finally {
  server.kill('SIGTERM');
  await stopped;
  await writeFile(path.join(base, 'server.stderr.txt'), stderr);
  if (opened) {
    const close = await call(['close']);
    console.log(close.stdout.trim());
  }
}
