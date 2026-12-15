import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import http from 'node:http';
import { copyFile, mkdir, readFile, realpath, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { auditClientTarball } from '../../distribution/audit.mjs';
import { localGitEnvironment } from '../../distribution/local-git-environment.mjs';
import { send, withDualWorkers } from '../../../tests/fixtures/runtime/idempotency-dual-harness-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const { values } = parseArgs({
  options: { host: { type: 'string' }, output: { type: 'string' }, sha256: { type: 'string' } }
});
assert.ok(values.host && values.output && values.sha256, 'Pass --host, --output and --sha256');
const host = await realpath(values.host);
const base = path.resolve(values.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
await mkdir(base, { recursive: true });

const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
assert.equal(archive.sha256, values.sha256);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), sha, file);

const cliBin = path.join(installed, 'src/cli/bin.js');
const sdk = await import(pathToFileURL(path.join(installed, 'dist/client/index.js')).href);
const authMod = await import(pathToFileURL(path.join(installed, 'dist/client/auth.js')).href);
const sseMod = await import(pathToFileURL(path.join(installed, 'dist/client/sse.js')).href);
const lockMod = await import(pathToFileURL(path.join(installed, 'src/cli/project-lock.js')).href);
const projMod = await import(pathToFileURL(path.join(installed, 'dist/client/core/projection.js')).href);
const unwrapMod = await import(pathToFileURL(path.join(installed, 'src/cli/unwrap-plan.js')).href);
const { env } = localGitEnvironment();

function runCli(cwd, args, allowFail = false) {
  try {
    const out = execFileSync(process.execPath, [cliBin, ...args], {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 60000,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { code: 0, text: out };
  } catch (err) {
    if (!allowFail) throw new Error(`CLI failed (${args.join(' ')}): ${err.stdout ?? ''}${err.stderr ?? ''}`);
    return { code: err.status ?? 1, text: String(err.stdout ?? '') + String(err.stderr ?? '') };
  }
}

async function mkCaseDir(name, config) {
  const dir = path.join(base, name);
  await mkdir(dir, { recursive: true });
  await symlink(path.join(host, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
  await copyFile(path.join(host, '.gitattributes'), path.join(dir, '.gitattributes'));
  await writeFile(path.join(dir, 'package.json'), '{"type":"module","private":true,"packageManager":"pnpm@10.29.2"}\n');
  if (config) await writeFile(path.join(dir, 'nds-api.config.json'), JSON.stringify(config, null, 2) + '\n');
  return dir;
}

async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const prevWin = globalThis.window;
  const baseURL = `http://127.0.0.1:${port}`;
  globalThis.window = { location: new URL(baseURL) };
  try {
    return await fn(baseURL);
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    await new Promise(r => server.close(r));
  }
}

const sampleSpec = (servers, paths) => ({
  openapi: '3.0.3',
  info: { title: 'RC1 Wave A', version: '1.0.0' },
  ...(servers ? { servers } : {}),
  paths
});

const results = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  candidate: { version: archive.version, sha256: archive.sha256, auditedModules: Object.keys(archive.hashes).length },
  experiments: {},
  completed: false
};

// E6 & E22: Formal 7 CLI commands, lock conflict & rollback on fault
{
  const initDir = await mkCaseDir('e22-init', null);
  assert.equal(runCli(initDir, ['init']).code, 0);
  assert.ok((await readFile(path.join(initDir, 'nds-api.config.json'), 'utf8')).includes('"sources"'));

  const dir = await mkCaseDir('e6-e22-cli', {
    version: 1,
    sources: [{ id: 'svc', origin: 'backend', output: 'src/api/svc', spec: { type: 'file', path: 'spec.json' } }]
  });
  const specV1 = sampleSpec([{ url: 'http://127.0.0.1:1/v1' }], {
    '/ping': {
      get: {
        operationId: 'ping',
        tags: ['sys'],
        responses: {
          200: {
            description: 'ok',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] }
              }
            }
          }
        }
      }
    }
  });
  await writeFile(path.join(dir, 'spec.json'), JSON.stringify(specV1, null, 2));
  assert.equal(runCli(dir, ['check']).code, 0);
  assert.equal(runCli(dir, ['pull']).code, 0);
  assert.equal(runCli(dir, ['diff', '--format', 'json']).code, 0);
  assert.equal(runCli(dir, ['apply']).code, 0);
  assert.equal(runCli(dir, ['generate', '--preview']).code, 0);
  assert.equal(runCli(dir, ['pull']).code, 0);
  assert.equal(runCli(dir, ['discard']).code, 0);
  const beforeHash = hash(await readFile(path.join(dir, 'src/api/svc/index.ts')));

  // Active project lock blocks concurrent acquire (E6)
  const owner = await lockMod.acquireProjectLock(dir);
  try {
    await assert.rejects(
      lockMod.acquireProjectLock(dir, { timeoutMs: 40 }),
      err => err.diagnostic?.code === 'CLI_LOCK_TIMEOUT'
    );
  } finally {
    await owner.release();
  }
  assert.equal(runCli(dir, ['generate']).code, 0);
  assert.equal(hash(await readFile(path.join(dir, 'src/api/svc/index.ts'))), beforeHash);

  // Fault injection: malformed spec fails pull without altering committed generated output (E22)
  await writeFile(path.join(dir, 'spec.json'), '{ invalid json');
  const badPull = runCli(dir, ['pull'], true);
  assert.notEqual(badPull.code, 0);
  assert.equal(hash(await readFile(path.join(dir, 'src/api/svc/index.ts'))), beforeHash);
  results.experiments.E6 = {
    passed: true,
    activeLockBlocked: 'CLI_LOCK_TIMEOUT',
    releasedAndRecovered: true,
    outputPreserved: true
  };
  results.experiments.E22 = {
    passed: true,
    ac: 'AC-112',
    commands: ['init', 'check', 'pull', 'diff', 'apply', 'discard', 'generate'],
    faultRollbackPreserved: true
  };
}

// E9: Dual-process durable idempotency using installed RC1 SDK
{
  const e9 = await withDualWorkers(async ({ a, b, proxy, readEffects }) => {
    const inst = await sdk.createNdsAPI({
      origins: [{ tag: 'backend', baseURL: proxy.baseURL, auth: 'none', concurrency: 4 }]
    });
    try {
      const ctx = sdk.createOperationContext(inst, {
        operation: { origin: 'backend', method: 'POST', path: '/write' },
        input: { json: { item: 'alpha' } },
        subject: 'user-a',
        target: 'orders'
      });
      await a.arm({ fault: 'post-commit-drop' });
      const call = (p, o) => inst.request(p, { origin: 'backend', ...o });
      await assert.rejects(send(call, ctx), e => e.kind === 'network');
      assert.equal(ctx.state, 'unknown');
      assert.equal(readEffects().length, 1);
      proxy.setTarget(b);
      const replayed = await send(call, ctx, '/write', { withResponse: true });
      assert.equal(replayed.headers.get('Idempotency-Replayed'), 'true');
      assert.equal(replayed.data.data.handledByPid, a.pid);
      assert.equal(readEffects().length, 1);
      return { passed: true, effects: readEffects().length, handledByPid: a.pid, replayedOnPid: b.pid };
    } finally {
      inst.destroy();
    }
  });
  results.experiments.E9 = e9;
}

// E16 (AC-52): Multi-servers change diagnostic without runtime routing side effects
{
  const dir = await mkCaseDir('e16-servers', {
    version: 1,
    sources: [{ id: 'multi', origin: 'backend', output: 'src/api/multi', spec: { type: 'file', path: 'spec.json' } }]
  });
  const paths = {
    '/info': {
      get: {
        operationId: 'getInfo',
        tags: ['sys'],
        responses: {
          200: {
            description: 'ok',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { route: { type: 'string' } }, required: ['route'] }
              }
            }
          }
        }
      }
    }
  };
  await writeFile(path.join(dir, 'spec.json'), JSON.stringify(sampleSpec([{ url: 'https://a.invalid/api' }], paths)));
  runCli(dir, ['pull']);
  runCli(dir, ['apply']);
  await writeFile(
    path.join(dir, 'spec.json'),
    JSON.stringify(sampleSpec([{ url: 'https://b.invalid/api' }, { url: 'https://c.invalid/v2' }], paths))
  );
  runCli(dir, ['pull']);
  const diff = runCli(dir, ['diff', '--format', 'json']);
  assert.match(diff.text, /server/iu);
  const hits = [];
  await withServer(
    (req, res) => {
      hits.push(req.url);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ route: 'proxy-origin' }));
    },
    async baseURL => {
      const inst = await sdk.createNdsAPI({ origins: [{ tag: 'backend', baseURL, auth: 'none' }] });
      try {
        const res = await inst.request('/info', { origin: 'backend' });
        assert.equal(res.route, 'proxy-origin');
      } finally {
        inst.destroy();
      }
    }
  );
  assert.deepEqual(hits, ['/info']);
  results.experiments.E16 = { passed: true, ac: 'AC-52', serverChangeReported: true, routedToConfiguredOrigin: true };
}

// E19 (AC-80): Custom JSON v1 conversion & CLI generation
{
  const samples = JSON.parse(
    await readFile(path.join(root, 'docs/development/request-api-ae-custom-definition.examples.json'), 'utf8')
  );
  const dir = await mkCaseDir('e19-custom-v1', {
    version: 1,
    sources: [
      {
        id: 'custom',
        origin: 'backend',
        output: 'src/api/custom',
        spec: { type: 'file', path: 'custom.json', format: 'nds-api' }
      }
    ]
  });
  await writeFile(path.join(dir, 'custom.json'), JSON.stringify(samples.valid[0].input, null, 2));
  runCli(dir, ['pull']);
  runCli(dir, ['apply']);
  const idx = await readFile(path.join(dir, 'src/api/custom/index.ts'), 'utf8');
  assert.ok(idx.length > 0);
  results.experiments.E19 = {
    passed: true,
    ac: 'AC-80',
    sampleId: samples.valid[0].id,
    generatedIndexBytes: idx.length
  };
}

// E20 (AC-90): Naming lock stability & read-only generate
{
  const dir = await mkCaseDir('e20-naming', {
    version: 1,
    sources: [{ id: 'nm', origin: 'backend', output: 'src/api/nm', spec: { type: 'file', path: 'spec.json' } }]
  });
  const spec1 = sampleSpec(null, {
    '/a': { get: { operationId: 'list_1', tags: ['items'], responses: { 200: { description: 'ok' } } } }
  });
  await writeFile(path.join(dir, 'spec.json'), JSON.stringify(spec1));
  runCli(dir, ['pull']);
  runCli(dir, ['apply']);
  const lockPath = path.join(dir, '.nds-api/baseline/nm/names.json');
  const lockBefore = hash(await readFile(lockPath));
  const spec2 = sampleSpec(null, {
    '/a': { get: { operationId: 'list_2', tags: ['items'], responses: { 200: { description: 'ok' } } } }
  });
  await writeFile(path.join(dir, 'spec.json'), JSON.stringify(spec2));
  runCli(dir, ['generate']);
  assert.equal(hash(await readFile(lockPath)), lockBefore);
  runCli(dir, ['pull']);
  runCli(dir, ['apply']);
  const lockedText = await readFile(path.join(dir, 'src/api/nm/index.ts'), 'utf8');
  assert.match(lockedText, /list_1/u);
  results.experiments.E20 = {
    passed: true,
    ac: 'AC-90',
    readOnlyGeneratePreservedLock: true,
    shiftedNameLocked: 'list_1'
  };
}

// E21: Default full response & optional projection via installed SDK
{
  const samples = JSON.parse(
    await readFile(path.join(root, 'docs/development/request-api-ae-response.examples.json'), 'utf8')
  );
  const sample = samples.runtime.find(s => !s.expected.errorCode && 'result' in s.expected);
  const { plan } = unwrapMod.compileProjection(
    { openapi: '3.1.0' },
    sample.bodySchema,
    sample.response.unwrap,
    'rc1',
    {},
    undefined
  );
  await withServer(
    (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(sample.body));
    },
    async baseURL => {
      const inst = await sdk.createNdsAPI({ origins: [{ tag: 'backend', baseURL, auth: 'none' }] });
      try {
        const full = await inst.request('/profile', { origin: 'backend' });
        assert.deepEqual(full, sample.body);
        const projected = projMod.projectResponse(full, plan);
        assert.deepEqual(projected, sample.expected.result);
        results.experiments.E21 = { passed: true, sampleId: sample.id, fullPreserved: true, projectedMatched: true };
      } finally {
        inst.destroy();
      }
    }
  );
}

// E26 (AC-154): Redirect security end-to-end (HTTP + SSE)
{
  const targetHits = [];
  await withServer(
    (req, res) => {
      targetHits.push({ url: req.url, auth: req.headers.authorization ?? null });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ leaked: true }));
    },
    async targetBase => {
      await withServer(
        (_req, res) => {
          res.writeHead(302, { location: `${targetBase}/secret` });
          res.end();
        },
        async originBase => {
          const provider = authMod.createBearerAuthProvider({
            readSnapshot: () => ({
              token: 'rc1-secret-token-never-leak',
              context: { id: 's1', sessionEpoch: 'e1', credentialVersion: 1 }
            }),
            subscribe: () => () => {}
          });
          const inst = await sdk.createNdsAPI({
            auth: { providers: { bearer: { allowOrigins: ['backend'], provider } } },
            origins: [{ tag: 'backend', baseURL: originBase, auth: { provider: 'bearer' } }]
          });
          try {
            await assert.rejects(
              inst.request('/start', { origin: 'backend', auth: { requirement: { type: 'http', scheme: 'bearer' } } }),
              e => e.errorCode === 'API_REDIRECT_BLOCKED'
            );
            const sse = sseMod.createSseClient(inst, {
              origin: 'backend',
              path: '/events',
              auth: { requirement: { type: 'http', scheme: 'bearer' } }
            });
            await assert.rejects(
              (async () => {
                for await (const _ev of sse) break;
              })(),
              e => e.errorCode === 'API_REDIRECT_BLOCKED' || e.kind === 'http' || e.kind === 'network'
            );
            sse.close();
          } finally {
            inst.destroy();
          }
        }
      );
    }
  );
  assert.equal(targetHits.length, 0, 'Redirect target must receive zero requests/credentials');
  results.experiments.E26 = { passed: true, ac: 'AC-154', httpBlocked: 'API_REDIRECT_BLOCKED', targetHits: 0 };
}

results.completed = Object.values(results.experiments).every(x => x.passed === true);
await writeFile(path.join(base, 'experiments-result.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
assert.equal(results.completed, true);
