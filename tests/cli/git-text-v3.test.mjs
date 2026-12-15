import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile, rm, mkdir, readdir, symlink } from 'node:fs/promises';
import { formatFixture, source, code } from '../fixtures/cli/workflow/format-host-v3.mjs';
import { initTestGit } from '../fixtures/cli/workflow/git-text-v3.mjs';
import { runGit } from '../../ae/src/cli/format/git-process.js';
import { createGitTextPolicy } from '../../ae/src/cli/format/git-text-policy.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
const file = 'src/api/index.ts';

test('the 1 MiB path input budget includes every NUL terminator, accepts the boundary and rejects one byte over', async () =>
  formatFixture([], async ({ root, stage }) => {
    const files = Array.from({ length: 4096 }, (_, index) =>
      `src/api/${String(index).padStart(4, '0')}`.padEnd(255, 'x')
    );
    assert.equal(Buffer.byteLength(files.join('\0') + '\0'), 1024 * 1024);
    const policy = await createGitTextPolicy(root, files, stage);
    assert.equal(policy.profile(files[0]).effective.eol, 'lf');
    files[0] += 'x';
    await assert.rejects(createGitTextPolicy(root, files, stage), code('FORMAT_GIT_LIMIT'));
  }));

test('missing project LF rules fail without initializing or rewriting the host Git/config', async () =>
  formatFixture([], async ({ root, stage, formatter }) => {
    await rm(path.join(root, '.gitattributes'));
    await assert.rejects(formatter([file]), code('FORMAT_GIT_LF_REQUIRED'));
    await assert.rejects(readFile(path.join(root, '.gitattributes')), { code: 'ENOENT' });
    await assert.rejects(readFile(path.join(root, '.git/HEAD')), { code: 'ENOENT' });
    assert.equal(
      (await readdir(stage)).some(name => name.startsWith('.git-text-')),
      false
    );
  }));

test('native Git handles macros, quoted Unicode/space paths and final-path nested precedence', async () =>
  formatFixture([], async ({ write, formatter }) => {
    await write(
      '.gitattributes',
      '[attr]nds-text text eol=lf\n"src/api/中文 space.ts" nds-text\nsrc/api/orders/** nds-text\n'
    );
    const special = 'src/api/中文 space.ts';
    const session = await formatter([special, 'src/api/orders/index.ts']);
    assert.equal((await session.format(special, source)).formatter.provider, 'ae');
    await session.assertCurrent();
    await write('src/api/orders/.gitattributes', '*.ts text eol=crlf\n');
    await assert.rejects(
      formatter([special, 'src/api/orders/index.ts']),
      error =>
        code('FORMAT_GIT_LF_REQUIRED')(error) && error.diagnostic.location.documentId === 'src/api/orders/index.ts'
    );
  }));

test('personal attribute files cannot substitute for versionable project rules', async () =>
  formatFixture([], async ({ root, formatter }) => {
    const { git, binary } = await initTestGit(root);
    const personal = path.join(root, '.personal-attributes');
    await writeFile(personal, 'src/api/** text eol=lf\n');
    await git(['config', 'core.attributesFile', personal]);
    await rm(path.join(root, '.gitattributes'));
    const actual = await runGit(binary, root, ['check-attr', 'eol', '--', file]);
    assert.match(actual.stdout, /eol: lf/u);
    await assert.rejects(formatter([file]), code('FORMAT_GIT_LF_REQUIRED'));
  }));

test('actual info/attributes overrides are checked; valid later changes also invalidate frozen profiles', async () =>
  formatFixture([], async ({ root, formatter }) => {
    await initTestGit(root);
    const info = path.join(root, '.git/info/attributes');
    await mkdir(path.dirname(info), { recursive: true });
    await writeFile(info, 'src/api/** text eol=crlf\n');
    await assert.rejects(formatter([file]), code('FORMAT_GIT_LF_REQUIRED'));
    await writeFile(info, 'src/api/** text eol=lf\n');
    const session = await formatter([file]);
    const original = session.profile(file);
    await writeFile(info, 'src/api/** text=auto eol=lf\n');
    assert.deepEqual(session.profile(file), original);
    await assert.rejects(session.assertCurrent(), code('FORMAT_INPUT_CHANGED'));
  }));

test('Git filters, ident, legacy crlf and encoding conversions are rejected including ambiguous literal states', async () =>
  formatFixture([], async ({ write, formatter }) => {
    for (const setting of [
      'filter=secret',
      'filter=unspecified',
      'filter=unset',
      '-filter',
      'ident',
      'crlf=input',
      'working-tree-encoding=UTF-16'
    ]) {
      await write('.gitattributes', `src/api/** text eol=lf ${setting}\n`);
      await assert.rejects(formatter([file]), code('FORMAT_GIT_CONVERSION_UNSUPPORTED'));
    }
    await write('.gitattributes', 'src/api/** text=auto eol=lf working-tree-encoding=UTF-8 !filter !ident !crlf\n');
    const session = await formatter([file]);
    assert.ok(!(await session.format(file, source)).code.includes('\r'));
  }));

test('querying actual filter configuration never executes it or exposes driver values', async () =>
  formatFixture([], async ({ root, formatter }) => {
    const { git } = await initTestGit(root);
    const marker = path.join(root, 'filter-executed');
    await writeFile(
      path.join(root, 'filter.cjs'),
      `require('node:fs').writeFileSync(${JSON.stringify(marker)},'bad');`
    );
    const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
    await git([
      'config',
      'filter.secret-value-do-not-log.clean',
      quote(process.execPath) + ' ' + quote(path.join(root, 'filter.cjs'))
    ]);
    await git(['config', 'core.fsmonitor', quote(process.execPath) + ' ' + quote(path.join(root, 'filter.cjs'))]);
    await mkdir(path.join(root, '.git/info'), { recursive: true });
    await writeFile(path.join(root, '.git/info/attributes'), 'src/api/** text eol=lf filter=secret-value-do-not-log\n');
    await assert.rejects(
      formatter([file]),
      error =>
        code('FORMAT_GIT_CONVERSION_UNSUPPORTED')(error) &&
        !JSON.stringify(error.diagnostic).includes('secret-value-do-not-log')
    );
    await assert.rejects(readFile(marker), { code: 'ENOENT' });
  }));

test('missing/new attribute ancestors are fenced and attribute-only changes alter profiles without code changes', async () =>
  formatFixture([], async ({ write, formatter }) => {
    const target = 'src/api/orders/index.ts';
    const first = await formatter([target]);
    assert.equal(first.readOnly['src/api/orders/.gitattributes'], null);
    await write('src/api/orders/.gitattributes', '*.ts text eol=lf\n');
    await assert.rejects(first.assertCurrent(), code('FORMAT_INPUT_CHANGED'));
    const second = await formatter([target]);
    const before = await second.format(target, source);
    await write('src/api/orders/.gitattributes', '# comment\n*.ts text eol=lf\n');
    const after = await (await formatter([target])).format(target, source);
    assert.equal(after.code, before.code);
    assert.notEqual(after.formatter.configSha256, before.formatter.configSha256);
  }));

test('Git warnings and project attribute symlinks are technical failures', async () =>
  formatFixture([], async ({ root, write, formatter }) => {
    await write('.gitattributes', 'src/api/** text eol=lf\n!src/api/** text\n');
    await assert.rejects(formatter([file]), code('FORMAT_GIT_QUERY_FAILED'));
    await write('real-attributes', 'src/api/** text eol=lf\n');
    await rm(path.join(root, '.gitattributes'));
    try {
      await symlink(path.join(root, 'real-attributes'), path.join(root, '.gitattributes'));
    } catch (error) {
      if (process.platform !== 'win32' || error?.code !== 'EPERM') throw error;
      await mkdir(path.join(root, 'real-attributes-dir'));
      await symlink(path.join(root, 'real-attributes-dir'), path.join(root, '.gitattributes'), 'junction');
    }
    await assert.rejects(formatter([file]), code('CLI_PATH_UNSAFE'));
  }));

test('LF survives real index checkout with autocrlf=true and eol=crlf, including Unicode paths', async () =>
  formatFixture([], async ({ root, write, formatter }) => {
    const { git } = await initTestGit(root);
    await git(['config', 'core.autocrlf', 'true']);
    await git(['config', 'core.eol', 'crlf']);
    const targets = ['src/api/中文 space.ts', 'src/api/nds-api.manifest.json'];
    const session = await formatter(targets);
    for (const target of targets)
      await write(target, (await session.format(target, target.endsWith('.json') ? '{"v":1}' : source)).code);
    const before = await Promise.all(targets.map(target => readFile(path.join(root, target))));
    await git(['add', '--', '.gitattributes', ...targets]);
    await git(['commit', '--quiet', '-m', 'fixture']);
    for (const target of targets) await rm(path.join(root, target));
    await git(['checkout-index', '--force', '--', ...targets]);
    for (const [index, target] of targets.entries()) {
      const actual = await readFile(path.join(root, target));
      assert.deepEqual(actual, before[index]);
      assert.equal(actual.includes(13), false);
    }
  }));

test('unsafe Git environment injection is rejected before querying another index', async () =>
  formatFixture([], async ({ formatter }) => {
    const previous = process.env.GIT_INDEX_FILE;
    process.env.GIT_INDEX_FILE = 'never-read-this-index';
    try {
      await assert.rejects(formatter([file]), code('FORMAT_GIT_ENV_UNSUPPORTED'));
    } finally {
      if (previous === undefined) delete process.env.GIT_INDEX_FILE;
      else process.env.GIT_INDEX_FILE = previous;
    }
  }));

test(
  'FIFO attribute files fail promptly in the actual reader, with the probe itself protected by a process deadline',
  { skip: process.platform === 'win32' ? 'POSIX FIFO fixture; Windows file-type acceptance remains separate' : false },
  async () =>
    formatFixture([], async ({ root }) => {
      const execute = promisify(execFile);
      await rm(path.join(root, '.gitattributes'));
      await execute('/usr/bin/mkfifo', [path.join(root, '.gitattributes')]);
      const module = pathToFileURL(path.resolve('ae/src/cli/foundation/local-files.js')).href;
      const result = await execute(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `const {readDataFile}=await import(${JSON.stringify(module)});try{await readDataFile(${JSON.stringify(root)},'.gitattributes');process.exitCode=1;}catch(error){if(error.diagnostic?.code!=='CLI_FILE_INVALID')throw error;console.log(error.diagnostic.code);}`
        ],
        { timeout: 2500, killSignal: 'SIGKILL' }
      );
      assert.equal(result.stdout.trim(), 'CLI_FILE_INVALID');
    })
);

test('isolated Git attribute check succeeds when stageRoot exceeds legacy Windows 247-char directory limit', async () =>
  formatFixture([], async ({ root, stage }) => {
    let deepStage = stage;
    while (deepStage.length < 220) deepStage = path.join(deepStage, 'win-long-segment');
    const pad = Math.max(0, 234 - deepStage.length);
    if (pad > 1) deepStage = path.join(deepStage, 'a'.repeat(pad - 1));
    await mkdir(deepStage, { recursive: true });
    const policy = await createGitTextPolicy(root, [file], deepStage);
    assert.equal(policy.profile(file).effective.eol, 'lf');
    assert.equal(
      (await readdir(deepStage)).some(name => name.startsWith('.git-text-')),
      false
    );
  }));
