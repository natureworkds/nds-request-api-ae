import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
test('提交范围排除上游历史，但拒绝新增英文描述与不合规 PR 标题', async () => {
  const owned = await mkdtemp(path.join(tmpdir(), 'nds-commit-range-'));
  const source = path.resolve(import.meta.dirname, '../..');
  const run = (command, args) =>
    spawnSync(command, args, { cwd: owned, encoding: 'utf8', shell: false, windowsHide: true });
  const git = args => {
    const result = run('git', args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const check = env =>
    spawnSync(process.execPath, ['scripts/verify-ci-commits.mjs'], {
      cwd: owned,
      encoding: 'utf8',
      shell: false,
      env: { ...process.env, GITHUB_EVENT_PATH: '', ...env }
    });
  try {
    await mkdir(path.join(owned, 'scripts/governance'), { recursive: true });
    await mkdir(path.join(owned, 'config'));
    await cp(path.join(source, 'scripts/verify-ci-commits.mjs'), path.join(owned, 'scripts/verify-ci-commits.mjs'));
    await cp(path.join(source, 'scripts/governance/policy.mjs'), path.join(owned, 'scripts/governance/policy.mjs'));
    git(['init', '--initial-branch=main']);
    git([
      '-c',
      'user.name=NDS test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '--allow-empty',
      '-m',
      'Legacy upstream history'
    ]);
    const base = git(['rev-parse', 'HEAD']);
    await writeFile(path.join(owned, 'config/commit-policy.json'), JSON.stringify({ inheritedBase: base }));
    git([
      '-c',
      'user.name=NDS test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '--allow-empty',
      '-m',
      'feat: 增加请求能力'
    ]);
    assert.equal(check().status, 0);
    git([
      '-c',
      'user.name=NDS test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '--allow-empty',
      '-m',
      'fix: english only'
    ]);
    assert.equal(check().status, 1);
    git([
      '-c',
      'user.name=NDS test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '--amend',
      '--allow-empty',
      '-m',
      'fix: 修复请求行为'
    ]);
    const event = path.join(owned, 'event.json');
    await writeFile(event, JSON.stringify({ pull_request: { base: { sha: base }, title: 'feat: english only' } }));
    assert.equal(check({ GITHUB_EVENT_PATH: event }).status, 1);
    await writeFile(event, JSON.stringify({ pull_request: { base: { sha: base }, title: 'feat: 增加请求能力' } }));
    assert.equal(check({ GITHUB_EVENT_PATH: event }).status, 0);
  } finally {
    // Only remove this exact mkdtemp result, never a computed project or source directory.
    await rm(owned, { recursive: true, force: true });
  }
});
