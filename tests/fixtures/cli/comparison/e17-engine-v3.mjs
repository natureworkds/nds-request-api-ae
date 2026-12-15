import assert from 'node:assert/strict';
import { mkdtemp, cp, mkdir, writeFile, readFile, realpath, symlink, rm, chmod } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { cliFixture, schema, diagnostic } from '../workflow/cli-host-v3.mjs';
import { sha256 } from '../../../../ae/src/cli/foundation/local-files.js';
import { resolveGit } from '../../../../ae/src/cli/format/git-process.js';
const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const require = createRequire(new URL('../../../../ae/package.json', import.meta.url));
const execute = promisify(execFile);
// Copies only to a disposable SDK. Installed dependencies and real binaries are never edited.
// Failure executables below intentionally cannot provide successful comparison evidence.
export async function e17EngineEvidence() {
  const isolated = await mkdtemp(path.join(tmpdir(), 'nds E17 engine '));
  try {
    const sdk = path.join(isolated, 'sdk'),
      emptyPath = path.join(isolated, 'empty-path');
    await mkdir(emptyPath);
    await cp(path.join(repository, 'ae/src/cli'), path.join(sdk, 'src/cli'), { recursive: true });
    const packageText = await readFile(path.join(repository, 'ae/package.json'), 'utf8');
    const packageData = JSON.parse(packageText);
    await writeFile(path.join(sdk, 'package.json'), packageText);
    await mkdir(path.join(sdk, 'node_modules/@oasdiff-js'), { recursive: true });
    for (const name of Object.keys(packageData.dependencies).filter(name => name !== '@oasdiff-js/oasdiff-js')) {
      const target = path.join(sdk, 'node_modules', name);
      await mkdir(path.dirname(target), { recursive: true });
      await symlink(
        await realpath(path.join(repository, 'ae/node_modules', name)),
        target,
        process.platform === 'win32' ? 'junction' : 'dir'
      );
    }
    const wrapperRoot = path.dirname(path.dirname(require.resolve('@oasdiff-js/oasdiff-js')));
    await cp(wrapperRoot, path.join(sdk, 'node_modules/@oasdiff-js/oasdiff-js'), { recursive: true });
    const wrapper = await import(pathToFileURL(require.resolve('@oasdiff-js/oasdiff-js')).href);
    const binary = await wrapper.resolveBinary();
    const nativeRoot = path.dirname(path.dirname(binary));
    const nativePackage = JSON.parse(await readFile(path.join(nativeRoot, 'package.json'), 'utf8'));
    const native = path.join(sdk, 'node_modules', nativePackage.name);
    const targetBinary = path.join(native, path.relative(nativeRoot, binary));
    const records = [];
    let offline = { status: 'unverified', reason: 'No verified OS network-denial facility on this platform.' };
    await cliFixture(async ({ root, config, writeConfig, invoke, capture }) => {
      config.sources.splice(1);
      await writeConfig();
      for (const command of ['pull', 'apply']) {
        const result = await invoke([command, '--source', 'orders']);
        assert.equal(result.code, 0, result.stderr);
      }
      const changed = schema();
      changed.paths['/items'].get.summary = 'Changed for engine verification';
      await writeFile(path.join(root, 'orders.json'), JSON.stringify(changed));
      const frozen = await capture(['.nds-api/baseline', '.nds-api/candidates', '.nds-api/reports', 'src/api']);
      const run = async () =>
        execute(process.execPath, [path.join(sdk, 'src/cli/bin.js'), 'pull', '--source', 'orders'], {
          cwd: root,
          env: { ...process.env, PATH: emptyPath },
          timeout: 30000,
          maxBuffer: 4 * 1024 * 1024
        }).then(
          result => ({ code: 0, ...result }),
          error => ({ code: error.code, stdout: error.stdout, stderr: error.stderr })
        );
      for (const [mode, expected] of [
        ['missing-package', 'COMPARISON_ENGINE_UNAVAILABLE'],
        ['missing-binary', 'COMPARISON_ENGINE_UNAVAILABLE'],
        ['non-executable', 'COMPARISON_ENGINE_FAILED'],
        ['invalid-version', 'COMPARISON_ENGINE_INVALID'],
        ['malformed-json', 'COMPARISON_ENGINE_FAILED'],
        ['invalid-shape', 'COMPARISON_ENGINE_INVALID'],
        ['nonzero-exit', 'COMPARISON_ENGINE_FAILED']
      ]) {
        if (
          process.platform === 'win32' &&
          ['invalid-version', 'malformed-json', 'invalid-shape', 'nonzero-exit'].includes(mode)
        ) {
          records.push({ mode, status: 'unverified-posix-shebang-on-win32' });
          continue;
        }
        await rm(native, { recursive: true, force: true });
        if (mode !== 'missing-package') {
          await mkdir(path.dirname(targetBinary), { recursive: true });
          await cp(path.join(nativeRoot, 'package.json'), path.join(native, 'package.json'));
          await cp(path.join(nativeRoot, 'index.js'), path.join(native, 'index.js'));
        }
        if (!['missing-package', 'missing-binary'].includes(mode)) {
          const content = `#!${process.execPath}\nif(process.argv.includes('--version')){process.stdout.write(${JSON.stringify(mode === 'invalid-version' ? 'unrecognized-version' : 'oasdiff version 1.15.0\n')});}else{${mode === 'nonzero-exit' ? "process.stderr.write('synthetic-private-path');process.exitCode=9;" : `process.stdout.write(${JSON.stringify(mode === 'invalid-shape' ? '{}' : '{not-json')});`}}\n`;
          await writeFile(targetBinary, content);
          await chmod(targetBinary, mode === 'non-executable' ? 0o600 : 0o700);
        }
        const result = await run();
        assert.equal(result.code, 1, result.stderr);
        assert.equal(diagnostic(result).code, expected, result.stderr);
        assert.ok(!result.stderr.includes('synthetic-private-path') && !result.stderr.includes(isolated));
        assert.equal(result.stdout, '');
        assert.deepEqual(
          await capture(['.nds-api/baseline', '.nds-api/candidates', '.nds-api/reports', 'src/api']),
          frozen
        );
        records.push({
          mode,
          exitCode: result.code,
          diagnostic: diagnostic(result),
          formalAndCandidatePreserved: true
        });
      }
      await rm(native, { recursive: true, force: true });
      await cp(nativeRoot, native, { recursive: true });
      const result = await run();
      assert.equal(result.code, 0, result.stderr);
      const report = JSON.parse(await readFile(path.join(root, '.nds-api/candidates/orders/changes.json'), 'utf8'));
      assert.equal(report.profile.engine.version, nativePackage.version);
      assert.equal(report.profile.engine.artifactSha256, sha256(await readFile(binary)));
      assert.deepEqual(
        await capture(['.nds-api/baseline', 'src/api']),
        Object.fromEntries(Object.entries(frozen).filter(([file]) => !file.startsWith('.nds-api/reports/')))
      );
      records.push({
        mode: 'real-copied-binary-no-global-tools',
        exitCode: 0,
        profile: report.profile.engine,
        analysis: report.analysis,
        dependencyPackage: nativePackage.name
      });
      if (process.platform === 'darwin') {
        const policy = '(version 1) (allow default) (deny network*)';
        const options = { cwd: root, env: { ...process.env, PATH: emptyPath }, timeout: 30000 };
        const control = await execute(
          '/usr/bin/sandbox-exec',
          [
            '-p',
            policy,
            process.execPath,
            '-e',
            "const net=require('node:net');const s=net.connect({host:'127.0.0.1',port:9});s.on('error',e=>process.stdout.write(JSON.stringify({code:e.code})));"
          ],
          options
        ).catch(error => {
          if (/sandbox_apply: Operation not permitted/u.test(error.stderr ?? '')) return null;
          throw error;
        });
        if (control) {
          assert.equal(JSON.parse(control.stdout).code, 'EPERM');
          const denied = await execute(
            '/usr/bin/sandbox-exec',
            ['-p', policy, process.execPath, path.join(sdk, 'src/cli/bin.js'), 'pull', '--source', 'orders'],
            options
          );
          assert.ok(denied.stdout.includes('analysis'));
          assert.deepEqual(
            JSON.parse(await readFile(path.join(root, '.nds-api/candidates/orders/changes.json'), 'utf8')),
            report
          );
          // Generation requires Git LF checks; whitelist that actual executable, no global toolchain.
          await symlink(await resolveGit(root), path.join(emptyPath, 'git'));
          await execute(
            '/usr/bin/sandbox-exec',
            ['-p', policy, process.execPath, path.join(sdk, 'src/cli/bin.js'), 'discard', '--source', 'orders'],
            options
          );
          const formal = await capture(['.nds-api/baseline', 'src/api']);
          const generation = await execute(
            '/usr/bin/sandbox-exec',
            [
              '-p',
              policy,
              process.execPath,
              path.join(sdk, 'src/cli/bin.js'),
              'generate',
              '--source',
              'orders',
              '--preview'
            ],
            options
          );
          assert.ok(generation.stdout.includes('code'));
          assert.deepEqual(await capture(['.nds-api/baseline', 'src/api']), formal);
          offline = {
            status: 'verified',
            reason:
              'macOS sandbox denied network for Node/native children; EPERM negative control; real file-source CLI pull and generation/strict-type preview completed. Only Git was whitelisted for LF checks; no new dependencies installed.'
          };
        }
      }
    });
    return {
      platform: process.platform,
      arch: process.arch,
      distribution: 'isolated installed-wrapper/native-package copy; not tarball installation',
      offline,
      records
    };
  } finally {
    await rm(isolated, { recursive: true, force: true });
  }
}
