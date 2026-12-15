import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { platformProfile } from '../../scripts/verification/host/platform-profile-v3.mjs';
import {
  chromiumExecutable,
  firefoxPaths,
  firefoxInstallation,
  startOwnedBrowser,
  stopAcceptanceServer
} from '../../scripts/verification/browser/native-browser-process-v3.mjs';

test('Windows Firefox accepts either its installation folder or exe, including spaces', () => {
  const directory = 'C:\\Program Files\\Mozilla Firefox';
  const expected = { executable: directory + '\\firefox.exe', ini: directory + '\\application.ini' };
  assert.deepEqual(firefoxPaths(directory, 'win32'), expected);
  assert.deepEqual(firefoxPaths(expected.executable, 'win32'), expected);
});

test('explicit Chromium never falls back when missing and Windows lookup recognizes Edge', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'native browser '));
  t.after(() => rm(root, { recursive: true, force: true }));
  const edge = path.join(root, 'msedge.exe');
  await writeFile(edge, 'test fixture', { mode: 0o700 });
  assert.equal(await chromiumExecutable(edge, 'win32', {}), edge);
  assert.equal(await chromiumExecutable(undefined, 'win32', { NDS_BROWSER_EXE: edge }), edge);
  await assert.rejects(chromiumExecutable(path.join(root, 'absent.exe'), 'win32', { NDS_BROWSER_EXE: edge }));
  await assert.rejects(chromiumExecutable(root, 'win32', {}));
  await assert.rejects(chromiumExecutable(undefined, 'win32', {}));
});

test('Firefox metadata accepts BOM/CRLF and rejects missing executables', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'firefox metadata '));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = firefoxPaths(root);
  await mkdir(path.dirname(files.ini), { recursive: true });
  await writeFile(files.ini, '\uFEFF[App]\r\nVersion=124.0\r\nBuildID=20240311152624\r\n');
  await assert.rejects(firefoxInstallation(root), { code: 'ENOENT' });
  await mkdir(path.dirname(files.executable), { recursive: true });
  await writeFile(files.executable, 'fixture', { mode: 0o700 });
  const info = await firefoxInstallation(root);
  assert.equal(info.version, '124.0');
  assert.equal(info.buildId, '20240311152624');
});

test('failed native spawn rejects once and owned process shutdown is repeatable', async () => {
  for (let i = 0; i < 2; i++) await assert.rejects(startOwnedBrowser('/missing/nds/browser', []), { code: 'ENOENT' });
  const browser = await startOwnedBrowser(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);
  await browser.stop();
  await browser.stop();
});

test('fixture shutdown uses IPC and waits for graceful completion before returning', async () => {
  const worker = await startOwnedBrowser(
    process.execPath,
    ['-e', 'process.on("message", m => { if(m === "finish-install") process.exit(0); });'],
    { stdio: ['ignore', 'ignore', 'pipe', 'ipc'] }
  );
  await stopAcceptanceServer(worker.child, worker.closed, 'finish-install');
  assert.equal(worker.child.exitCode, 0);
  await stopAcceptanceServer(worker.child, worker.closed, 'finish-install');
});

test('PowerShell UTF-8 BOM platform profiles retain the frozen candidate and output', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'windows profile '));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'platform.json');
  const profile = { version: '3.0.0-alpha.12', sha256: 'f'.repeat(64), output: '.workbuddy/windows-profile-test' };
  await writeFile(file, '\uFEFF' + JSON.stringify(profile));
  const argv = process.argv;
  try {
    process.argv = [argv[0], argv[1], '--platform-profile', file];
    assert.deepEqual((await platformProfile()).profile, profile);
  } finally {
    process.argv = argv;
  }
});
