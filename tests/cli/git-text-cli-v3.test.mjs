import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { cliFixture, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { gitTextRules, initTestGit } from '../fixtures/cli/workflow/git-text-v3.mjs';
import { readRootConfigSnapshot } from '../../ae/src/cli/sources/source-config.js';
import { acquireProjectLock } from '../../ae/src/cli/transaction/project-lock.js';
import { prepareAdoption } from '../../ae/src/cli/workflow/adoption-plan.js';
import { commitTransaction } from '../../ae/src/cli/transaction/transaction.js';
import { recoverTransactions } from '../../ae/src/cli/transaction/transaction-recovery.js';
const selected = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);
const rejected = code => error => error.diagnostic?.code === code;

test('schema commands work without Git/rules; code previews and apply fail without partial publication or config edits', async () =>
  cliFixture(async ({ root, invoke, capture }) => {
    await rm(path.join(root, '.gitattributes'));
    ok(await invoke(['check', ...selected], { PATH: '' }));
    ok(await invoke(['pull', ...selected], { PATH: '' }));
    ok(await invoke(['diff', ...selected], { PATH: '' }));
    const paths = ['.nds-api/baseline', 'src/api', '.nds-api/candidates'],
      before = await capture(paths);
    const missing = await invoke(['apply', ...selected], { PATH: '' });
    assert.equal(missing.code, 1);
    assert.equal(diagnostic(missing).code, 'FORMAT_GIT_UNAVAILABLE');
    const noRules = await invoke(['diff', ...selected, '--code']);
    assert.equal(noRules.code, 1);
    assert.equal(diagnostic(noRules).code, 'FORMAT_GIT_LF_REQUIRED');
    assert.deepEqual(await capture(paths), before);
    await assert.rejects(readFile(path.join(root, '.gitattributes')), { code: 'ENOENT' });
  }));

test('baseline and content-addressed report paths require their own persistent LF rules', async () =>
  cliFixture(async ({ root, invoke, capture }) => {
    await writeFile(path.join(root, '.gitattributes'), 'src/api/** text eol=lf\n');
    ok(await invoke(['pull', ...selected]));
    const before = await capture();
    let failed = await invoke(['diff', ...selected, '--code']);
    assert.equal(failed.code, 1);
    assert.equal(diagnostic(failed).code, 'FORMAT_GIT_LF_REQUIRED');
    assert.match(diagnostic(failed).location.documentId, /^\.nds-api\/baseline\/orders\//u);
    await writeFile(path.join(root, '.gitattributes'), 'src/api/** text eol=lf\n.nds-api/baseline/** text eol=lf\n');
    ok(await invoke(['diff', ...selected, '--code']));
    failed = await invoke(['apply', ...selected]);
    assert.equal(failed.code, 1);
    assert.equal(diagnostic(failed).code, 'FORMAT_GIT_LF_REQUIRED');
    assert.match(diagnostic(failed).location.documentId, /^\.nds-api\/reports\/orders\/[a-f0-9]{64}\.json$/u);
    assert.deepEqual(await capture(), before);
    await writeFile(path.join(root, '.gitattributes'), gitTextRules);
    ok(await invoke(['apply', ...selected]));
  }));

test('actual Git index and baseline stay unchanged during generate; attribute-only profile changes stay metadata-only', async () =>
  cliFixture(async ({ root, invoke, capture, json }) => {
    const { git } = await initTestGit(root);
    await git(['add', '--', '.gitattributes']);
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    const before = await capture(),
      index = await readFile(path.join(root, '.git/index')),
      attributes = await readFile(path.join(root, '.gitattributes'));
    await writeFile(path.join(root, 'orders.json'), 'invalid current source: generate must not read it');
    ok(await invoke(['generate', ...selected, '--preview']));
    ok(await invoke(['generate', ...selected]));
    assert.deepEqual(await capture(), before);
    assert.deepEqual(await readFile(path.join(root, '.git/index')), index);
    assert.deepEqual(await readFile(path.join(root, '.gitattributes')), attributes);
    await writeFile(path.join(root, '.gitattributes'), '# text policy note\n' + gitTextRules);
    const generated = await invoke(['generate', ...selected]);
    ok(generated);
    assert.match(generated.stdout, /code METADATA_ONLY;/u);
    const after = await capture();
    for (const [file, hash] of Object.entries(before))
      if (file !== 'src/api/nds-api.manifest.json') assert.equal(after[file], hash, file);
    assert.notEqual(after['src/api/nds-api.manifest.json'], before['src/api/nds-api.manifest.json']);
    const manifest = await json('src/api/nds-api.manifest.json');
    assert.ok(Object.keys(manifest.profiles).length >= 1);
    assert.deepEqual(await readFile(path.join(root, '.git/index')), index);
  }));

test('attribute drift interrupts a real adoption; unknown inputs block recovery, restored inputs recover without Git', async () =>
  cliFixture(async ({ root, invoke, capture }) => {
    ok(await invoke(['pull', ...selected]));
    const before = await capture(),
      original = await readFile(path.join(root, '.gitattributes'));
    const snapshot = await readRootConfigSnapshot(root),
      lock = await acquireProjectLock(root);
    try {
      const prepared = await prepareAdoption(root, snapshot.config, ['orders']);
      await prepared.assertEnvironment();
      let injected = false;
      await assert.rejects(
        commitTransaction(
          root,
          lock,
          {
            operation: 'apply',
            sourceIds: ['orders'],
            outputRoots: prepared.outputRoots,
            writes: prepared.writes,
            readOnly: { ...snapshot.readOnly, ...prepared.readOnly },
            cleanup: prepared.cleanup
          },
          async point => {
            if (point === 'INSTALLED:src/api/bind.ts') {
              injected = true;
              await writeFile(path.join(root, '.gitattributes'), '# changed during commit\n' + gitTextRules);
            }
          }
        ),
        rejected('CLI_INPUT_CHANGED')
      );
      assert.equal(injected, true);
      const interrupted = await capture();
      assert.notDeepEqual(interrupted, before);
      await assert.rejects(recoverTransactions(root, lock), rejected('CLI_INPUT_CHANGED'));
      assert.deepEqual(await capture(), interrupted);
      await writeFile(path.join(root, '.gitattributes'), original);
      const previous = process.env.PATH;
      process.env.PATH = '';
      try {
        const recovered = await recoverTransactions(root, lock);
        assert.equal(recovered[0].result, 'rolled-back');
      } finally {
        if (previous === undefined) delete process.env.PATH;
        else process.env.PATH = previous;
      }
      assert.deepEqual(await capture(), before);
    } finally {
      await lock.release();
    }
    ok(await invoke(['apply', ...selected]));
  }));
