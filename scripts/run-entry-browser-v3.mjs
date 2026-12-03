import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { runNativeEntryBrowser } from './profile-entry-native-browser-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profileFile = path.resolve(process.argv[2]);
const profile = JSON.parse(await readFile(profileFile, 'utf8')),
  base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
const output = path.join(base, 'browser');
await mkdir(output);
const driver = await readFile(path.join(root, 'tests/fixtures/profile-entry-browser-v3.txt'), 'utf8');
if (process.platform === 'win32' || profile.transport === 'playwright-node') {
  await runNativeEntryBrowser(base, output, profile, driver, root);
  console.log(JSON.stringify({ base, completed: true, transport: 'playwright-node', fixtureOnly: true }));
  process.exit(0);
}
const cli = path.join(
  process.env.CODEX_HOME ?? path.join(process.env.HOME, '.codex'),
  'skills/playwright/scripts/playwright_cli.sh'
);
const session = profile.session ?? 'alpha8-entry-20261116',
  env = { ...process.env, npm_config_offline: 'true' };
const server = spawn(process.execPath, ['scripts/serve-entry-profile-v3.mjs', base], {
  cwd: root,
  env,
  stdio: ['ignore', 'pipe', 'pipe']
});
const closed = new Promise(resolve => server.once('close', resolve));
let stderr = '',
  opened = false;
server.stderr.on('data', chunk => {
  stderr += chunk;
});
const call = (args, timeout = 30000) =>
  promisify(execFile)(cli, ['-s=' + session, ...args], { cwd: base, env, timeout, maxBuffer: 16 * 1024 * 1024 });
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => {
      if (code) reject(new Error(stderr));
    });
  });
  await call(['open', 'http://127.0.0.1:9550', '--browser', 'chrome']);
  opened = true;
  const snapshot = await call(['snapshot']);
  await writeFile(path.join(output, 'snapshot.cli.txt'), snapshot.stdout);
  assert.ok(snapshot.stdout.includes('ready'));
  const run = await call(['run-code', driver], 180000);
  await writeFile(path.join(output, 'run.cli.txt'), run.stdout + run.stderr);
  assert.ok(!run.stdout.includes('### Error'));
  const log = await call(['console']);
  await writeFile(path.join(output, 'console.cli.txt'), log.stdout + log.stderr);
} finally {
  try {
    if (opened) await call(['close']);
  } finally {
    server.kill('SIGTERM');
    await closed;
    await writeFile(path.join(base, 'server.stderr.txt'), stderr);
  }
}
console.log(JSON.stringify({ base, completed: true, fixtureOnly: true }));
