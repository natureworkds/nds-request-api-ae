import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../distribution/audit.mjs';
import { localGitEnvironment } from '../../distribution/local-git-environment.mjs';

assert.equal(process.version, 'v22.22.2');
const base = '.workbuddy/alpha12-quasar-deps-20261201';
const state = JSON.parse(await readFile('.workbuddy/install-v3/session.json', 'utf8'));
assert.equal(state.phase, 'prepared');
const artifact = await auditClientTarball(state.artifact.file);
assert.equal(artifact.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');

const expectedModules = [
  'workbox-build',
  'vite-plugin-vue-devtools',
  '@quasar/extras',
  'electron-builder',
  'builder-util',
  '@electron/packager',
  'pinia'
];

function normalizeAppViteFile(file) {
  if (!file) return null;
  const marker = '/@quasar/app-vite/';
  const idx = file.lastIndexOf(marker);
  return idx >= 0 ? file.slice(idx + 1) : file;
}

function compileSource(ts, filePath, sourceText, skipLibCheck) {
  const options = {
    noEmit: true,
    strict: true,
    skipLibCheck,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: []
  };
  const host = ts.createCompilerHost(options, true);
  const origGetSourceFile = host.getSourceFile.bind(host);
  const origReadFile = host.readFile.bind(host);
  const origFileExists = host.fileExists.bind(host);
  const resolvedTarget = path.resolve(filePath);
  host.fileExists = f => path.resolve(f) === resolvedTarget || origFileExists(f);
  host.readFile = f => (path.resolve(f) === resolvedTarget ? sourceText : origReadFile(f));
  host.getSourceFile = (f, lang, onErr, create) =>
    path.resolve(f) === resolvedTarget
      ? ts.createSourceFile(f, sourceText, lang)
      : origGetSourceFile(f, lang, onErr, create);
  const program = ts.createProgram([filePath], options, host);
  return ts.getPreEmitDiagnostics(program).map(d => {
    const line = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : null;
    const file = d.file?.fileName ?? null;
    return {
      code: d.code,
      file,
      relFile: normalizeAppViteFile(file),
      line,
      message: ts.flattenDiagnosticMessageText(d.messageText, '\n')
    };
  });
}

const quasarFixture = await readFile('tests/fixtures/host/install-quasar-signatures-alpha12-v3.ts.txt', 'utf8');
const quasarOnlySource = [
  "import type { BootCallback } from '@quasar/app-vite';",
  'export type Check = Parameters<BootCallback>[0];'
].join('\n');

const aeNonQuasarSource = [
  "import type { NdsRequestConfig, ApiError } from 'quasar-app-extension-nds-request-api';",
  "import type { NdsAPI, HttpResult } from 'quasar-app-extension-nds-request-api/core';",
  "import type { GeneratedOperation } from 'quasar-app-extension-nds-request-api/generated';",
  "import type { AuthProvider } from 'quasar-app-extension-nds-request-api/auth';",
  "import type { SseClient } from 'quasar-app-extension-nds-request-api/sse';",
  "import type { WsClient } from 'quasar-app-extension-nds-request-api/ws';",
  'export type AllNonQuasar = [NdsRequestConfig, ApiError, NdsAPI, GeneratedOperation<[], HttpResult<void, void, 200>, Record<never, never>>, AuthProvider, SseClient, WsClient];'
].join('\n');

const aeAllEntriesSource = [
  "import type * as RootMod from 'quasar-app-extension-nds-request-api';",
  "import type * as CoreMod from 'quasar-app-extension-nds-request-api/core';",
  "import type * as GenMod from 'quasar-app-extension-nds-request-api/generated';",
  "import type * as AuthMod from 'quasar-app-extension-nds-request-api/auth';",
  "import type * as SseMod from 'quasar-app-extension-nds-request-api/sse';",
  "import type * as WsMod from 'quasar-app-extension-nds-request-api/ws';",
  "import type BootDefault from 'quasar-app-extension-nds-request-api/quasar/boot';",
  'export type EntriesRef = [typeof RootMod, typeof CoreMod, typeof GenMod, typeof AuthMod, typeof SseMod, typeof WsMod, typeof BootDefault];',
  quasarFixture
].join('\n');

const { env } = localGitEnvironment();
const result = { version: '1.0', date: '2026-12-01', candidate: artifact, hosts: [], completed: false };

for (const host of state.hosts) {
  for (const [file, expected] of Object.entries(artifact.hashes)) {
    const actual = createHash('sha256')
      .update(await readFile(path.join(host.installed, file)))
      .digest('hex');
    assert.equal(actual, expected);
  }
  const req = createRequire(path.join(host.root, 'package.json'));
  const ts = req('typescript');
  const appVitePkg = JSON.parse(
    await readFile(path.join(host.root, 'node_modules/@quasar/app-vite/package.json'), 'utf8')
  );
  const quasarTsconfig = JSON.parse(await readFile(path.join(host.root, '.quasar/tsconfig.json'), 'utf8'));
  assert.equal(quasarTsconfig.compilerOptions.skipLibCheck, true);

  const qOnlyDiags = compileSource(ts, path.join(host.root, 'probe-quasar-only.ts'), quasarOnlySource, false);
  assert.equal(qOnlyDiags.length, 11);
  assert.ok(qOnlyDiags.every(d => d.code === 2307 && d.relFile?.startsWith('@quasar/app-vite/types/')));
  const qOnlyModules = [
    ...new Set(qOnlyDiags.map(d => /Cannot find module '([^']+)'/u.exec(d.message)?.[1]).filter(Boolean))
  ];
  assert.deepEqual([...qOnlyModules].sort(), [...expectedModules].sort());

  const aeAllFile = path.join(host.root, 'probe-ae-all.ts');
  const aeAllPos = compileSource(ts, aeAllFile, aeAllEntriesSource, false);
  const aeOwnedErrors = aeAllPos.filter(d => d.file?.includes('quasar-app-extension-nds-request-api'));
  const aeAppViteErrors = aeAllPos.filter(d => d.relFile?.startsWith('@quasar/app-vite/types/'));
  const aeConsumerErrors = aeAllPos.filter(d => d.file === aeAllFile);
  assert.equal(aeOwnedErrors.length, 0);
  assert.equal(aeConsumerErrors.length, 0);
  assert.equal(aeAppViteErrors.length, 11);
  const stripKey = d => `${d.code}:${d.relFile}:${d.line}:${d.message}`;
  assert.deepEqual(aeAppViteErrors.map(stripKey), qOnlyDiags.map(stripKey));

  const markers = aeAllEntriesSource
    .split('\n')
    .flatMap((line, index) => (line.includes('@ts-expect-error') ? [index + 2] : []));
  const aeAllNeg = compileSource(
    ts,
    aeAllFile,
    aeAllEntriesSource.replaceAll('@ts-expect-error', '@negative-case'),
    false
  );
  const missing = markers.filter(line => !aeAllNeg.some(d => d.file === aeAllFile && d.line === line));
  assert.deepEqual(missing, []);

  const aeNonQDiags = compileSource(ts, path.join(host.root, 'probe-ae-non-quasar.ts'), aeNonQuasarSource, false);
  assert.equal(aeNonQDiags.length, 0, JSON.stringify(aeNonQDiags));

  const probeCtxFile = path.join(host.root, 'src/quasar-context-check.ts');
  await writeFile(
    probeCtxFile,
    [
      "import { defineNdsRequestConfig, type QuasarRequestContext } from 'quasar-app-extension-nds-request-api/quasar';",
      'export default defineNdsRequestConfig({',
      '  configure(ctx: QuasarRequestContext) {',
      '    void ctx.app; void ctx.router; void ctx.signal;',
      "    return { origins: [{ tag: 'backend', baseURL: '/protocol/v1' }] };",
      '  }',
      '});'
    ].join('\n') + '\n'
  );
  let vueTscOutput = '';
  let vueTscCode = -1;
  try {
    const r = spawnSync('pnpm', ['typecheck'], { cwd: host.root, env, encoding: 'utf8', timeout: 120000 });
    vueTscCode = r.status;
    vueTscOutput = (r.stdout ?? '') + (r.stderr ?? '');
    assert.equal(vueTscCode, 0, vueTscOutput);
  } finally {
    await unlink(probeCtxFile).catch(() => {});
  }

  result.hosts.push({
    ts: host.ts,
    root: host.root,
    compiler: ts.version,
    appViteVersion: appVitePkg.version,
    quasarGeneratedSkipLibCheck: quasarTsconfig.compilerOptions.skipLibCheck,
    peerDepsMeta: Object.fromEntries(
      expectedModules.map(m => [
        m,
        {
          optionalPeer: appVitePkg.peerDependenciesMeta?.[m]?.optional === true,
          devDependencyOnly: Boolean(appVitePkg.devDependencies?.[m]) && !appVitePkg.peerDependencies?.[m]
        }
      ])
    ),
    suites: {
      quasarOnlyFull: {
        skipLibCheck: false,
        total: qOnlyDiags.length,
        missingModules: qOnlyModules,
        diagnostics: qOnlyDiags
      },
      aeAllEntriesFull: {
        skipLibCheck: false,
        aeOwnedCount: aeOwnedErrors.length,
        consumerPositiveCount: aeConsumerErrors.length,
        appViteCount: aeAppViteErrors.length,
        exactOneToOneMatchWithQuasarOnly: true,
        negativeMarkers: markers.length,
        missingNegativeLines: missing,
        diagnostics: aeAppViteErrors
      },
      aeNonQuasarFull: { skipLibCheck: false, total: aeNonQDiags.length },
      hostRealQuasarConfig: {
        command: 'pnpm typecheck',
        exitCode: vueTscCode,
        outputLines: vueTscOutput.trim().split('\n').length
      }
    }
  });
}

result.completed = result.hosts.length === 2;
await writeFile(base + '/result.json', JSON.stringify(result, null, 2) + '\n');
console.log(
  JSON.stringify(
    result.hosts.map(h => ({
      ts: h.ts,
      quasarOnly: h.suites.quasarOnlyFull.total,
      aeOwned: h.suites.aeAllEntriesFull.aeOwnedCount,
      aeAppViteMatch: h.suites.aeAllEntriesFull.exactOneToOneMatchWithQuasarOnly,
      aeNonQuasar: h.suites.aeNonQuasarFull.total,
      vueTscExit: h.suites.hostRealQuasarConfig.exitCode
    }))
  )
);
