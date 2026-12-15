import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { checkDirectories } from '../../scripts/governance/directories.mjs';

async function fixture(run) {
  const base = path.resolve(tmpdir());
  const root = await mkdtemp(path.join(base, 'nds-directory-policy-'));
  assert.ok(root.startsWith(base + path.sep));
  try {
    await mkdir(path.join(root, 'docs'));
    await writeFile(path.join(root, 'docs/guide.md'), '# Directory guide\n');
    const policy = {
      schemaVersion: 1,
      guide: 'docs/guide.md',
      boundaries: {
        '.': { src: '应用源码', docs: '开发资料', packages: '公共包' },
        src: { pages: '路由入口', features: '业务实现' }
      }
    };
    await run(root, policy);
  } finally {
    // root 由本测试在已确认的临时根下独占创建，无计算出的仓库删除路径。
    assert.ok(root.startsWith(base + path.sep));
    await rm(root, { recursive: true, force: true });
  }
}

test('目录政策允许正常扩展业务域与尚未创建的登记目录', async () => {
  await fixture(async (root, policy) => {
    await mkdir(path.join(root, 'src/features/order/components'), { recursive: true });
    await mkdir(path.join(root, 'src/pages/order'), { recursive: true });
    assert.deepEqual(await checkDirectories(root, policy), []);
  });
});

test('未登记的根目录、src 一级目录和公共包均被阻断', async () => {
  await fixture(async (root, policy) => {
    policy.boundaries.packages = { known: '已知公共包' };
    for (const directory of ['business', 'src/services', 'packages/order'])
      await mkdir(path.join(root, directory), { recursive: true });
    const failures = await checkDirectories(root, policy);
    for (const directory of ['business', 'src/services', 'packages/order'])
      assert.ok(
        failures.some(message => message.includes('目录未登记：' + directory)),
        directory
      );
  });
});

test('无效配置、逃逸路径、空职责和缺失说明不能静默通过', async () => {
  await fixture(async (root, policy) => {
    assert.ok((await checkDirectories(root, {})).length);
    assert.ok((await checkDirectories(root, { ...policy, guide: '../outside.md' })).length);
    assert.ok((await checkDirectories(root, { ...policy, guide: 'docs/missing.md' })).length);
    policy.boundaries['../outside'] = {};
    policy.boundaries.src.pages = ' ';
    const failures = await checkDirectories(root, policy);
    assert.ok(failures.some(message => message.includes('边界无效')));
    assert.ok(failures.some(message => message.includes('职责描述')));
  });
});

test('historical links require the archived document bytes, exact path and same file name', async () => {
  const { createHash } = await import('node:crypto');
  const { archivedLinks } = await import('../../scripts/governance/archived-links.mjs');
  const hash = createHash('sha256').update('frozen\n').digest('hex');
  const row = '| [run](../verification/run.md) | `tests/a.mjs` | [a.mjs](../../tests/cli/a.mjs) | `' + hash + '` |';
  const lookup = archivedLinks(row);
  const file = 'docs/verification/run.md';
  assert.equal(lookup(file, 'frozen\r\n', 'tests/a.mjs'), 'tests/cli/a.mjs');
  assert.equal(lookup(file, 'changed', 'tests/a.mjs'), undefined);
  assert.equal(lookup(file, 'frozen\n', 'tests/b.mjs'), undefined);
  assert.equal(lookup('docs/development/run.md', 'frozen\n', 'tests/a.mjs'), undefined);
  assert.throws(() => archivedLinks(row.replace('cli/a.mjs', 'cli/b.mjs')), /Invalid/);
  assert.throws(() => archivedLinks(row.replace('cli/a.mjs', '../a.mjs')), /Invalid/);
  assert.throws(() => archivedLinks(row + '\n' + row), /Duplicate/);
});
