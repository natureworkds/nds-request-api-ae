import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { inputHost, requestInputSpec } from '../../../tests/fixtures/cli/generation/request-input-v3.mjs';
import { cliFixture, diagnostic } from '../../../tests/fixtures/cli/workflow/cli-host-v3.mjs';
import { verifyGeneratedUsage } from '../../../tests/fixtures/cli/usage/generator-integrity-v3.mjs';
import { templateVersion, normalizerVersion, orvalVersion } from '../../../ae/src/cli/profiles/generation-profile.js';
import { stableJSON } from '../../../ae/src/cli/sources/source-normalize.js';

// Prerequisite: run pnpm test:rebuild on this exact tree and redirect its log to
// the documented file. This collector does not replace the full regression run.
const root = fileURLToPath(new URL('../../../', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const logName = 'rebuild-request-input-20261106.txt';
const log = await readFile(path.join(root, 'docs/verification', logName));
assert.match(log.toString(), /# tests 162\n/u);
assert.match(log.toString(), /# pass 162\n/u);
assert.match(log.toString(), /# fail 0\n/u);
const baseCommit = (await promisify(execFile)('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim();
const record = {
  recordVersion: '1.0',
  date: '2026-11-06',
  baseCommit,
  node: process.versions.node,
  pnpm: '10.29.2',
  platform: process.platform,
  arch: process.arch,
  profile: { templateVersion, normalizerVersion, orvalVersion },
  scope:
    'Local source, actual Orval/strict host types, Node HTTP/Fetch and native FormData. Not tarball/install/templ/browser/platform acceptance.',
  tests: {
    command: 'pnpm test:rebuild',
    log: logName,
    sha256: hash(log),
    total: 162,
    pass: 162,
    fail: 0,
    newCases: 16
  },
  checks: { formatCheck: null, governance: null, sourceAndLogHashesVerified: false },
  protocol: {},
  cli: {},
  unsupported: [],
  sourceSha256: {}
};
await inputHost(async ({ api, project, frozen, requests, read }) => {
  const types = await verifyGeneratedUsage(project, 'request-input-v3-usage.ts.txt', [
    'json',
    'xml',
    'upload',
    'result'
  ]);
  const observations = [];
  const capture = async (operation, args) => {
    const response = await api[operation](...args);
    observations.push({ operation, response });
    return response;
  };
  await capture('getSimple', [['a,b', 'a/b']]);
  await capture('getLabel', [['a.b', 'a/b']]);
  await capture('getMatrix', [{ R: 0, G: 2 }]);
  await capture('getRepeated', ['a/b']);
  await capture('getContent', [
    { filter: { title: '中文/+', enabled: false } },
    { 'X-Text': 'raw + text', 'X-Tags': ['a,b', 'x/y'] }
  ]);
  await capture('getContentPath', [{ title: 'a/b' }]);
  await capture('getQuery', [
    {
      required: ['one'],
      csv: ['a,b', 'c'],
      repeat: ['a b', '+'],
      space: ['a', 'b'],
      pipe: ['a', 'b'],
      flat: { R: 0 },
      deep: { G: 2 },
      term: '/a?x=1&b+v#pct%2F%',
      zero: 0,
      flag: false,
      none: null
    }
  ]);
  await capture('postJson', [{ title: 'fixture', enabled: false, optional: undefined }]);
  await capture('postText', ['中文 + fixture']);
  await capture('postBinary', [new Blob(['fixture-bytes'])]);
  await capture('postForm', [
    {
      title: '中文 + title',
      profile: { title: 'nested' },
      csv: ['a,b', 'c'],
      repeat: ['a', 'b'],
      space: ['a', 'b'],
      pipe: ['a', 'b'],
      flat: { R: 0 },
      deep: { G: 2 },
      term: '/a?x=1&b+v#',
      zero: 0,
      enabled: false
    }
  ]);
  await capture('postMultipart', [
    {
      file: new File(['fixture-file'], 'fixture.txt', { type: 'text/plain' }),
      files: [new Blob(['png'], { type: 'image/png' }), new File(['jpeg'], 'fixture.jpg', { type: 'image/jpeg' })],
      meta: { title: 'metadata' },
      records: [{ title: 'first' }, { title: 'second' }],
      tags: ['a', 'b'],
      zero: 0,
      enabled: false,
      note: '中文 + note'
    }
  ]);
  const before = requests.length,
    failures = [];
  for (const [operation, args] of [
    ['getQuery', [{ required: [] }]],
    ['getQuery', [{ required: ['one'], zero: NaN }]],
    ['postMultipart', [{ file: 'wrong', meta: { title: 'metadata' } }]],
    ['postJson', [{ title: 'fixture' }, { headers: { 'Content-Type': 'text/plain' } }]]
  ]) {
    await assert.rejects(api[operation](...args), error => {
      assert.equal(error.kind, 'config');
      assert.equal(error.context.sourceId, 'transport');
      failures.push({ operation, message: error.message, safeError: error.toJSON(), phase: error.context.phase });
      return true;
    });
  }
  assert.equal(requests.length, before);
  const files = [
    'src/api/bind.ts',
    'src/api/transport/transport.ts',
    'src/api/transport/index.ts',
    'src/api/factory.ts'
  ];
  const generatedSha256 = {};
  for (const file of files) generatedSha256[file] = hash(await read(file));
  record.protocol = {
    types,
    canonicalSha256: hash(stableJSON(frozen.canonical)),
    generatedSha256,
    observations,
    preflightFailures: failures,
    noNetworkForInvalidInputs: true,
    requestCount: requests.length
  };
});
for (const kind of ['cookie', 'part-header']) {
  const spec = requestInputSpec();
  if (kind === 'cookie')
    spec.paths['/query'].get.parameters.push({ name: 'sid', in: 'cookie', schema: { type: 'string' } });
  else
    spec.paths['/multipart'].post.requestBody.content['multipart/form-data'].encoding.meta.headers = {
      'X-Part': { schema: { type: 'string' } }
    };
  await assert.rejects(
    inputHost(() => assert.fail('unsupported input must not generate'), spec),
    error => {
      assert.ok(error.diagnostic.code.startsWith('GENERATION_'));
      record.unsupported.push({ kind, diagnostic: error.diagnostic });
      return true;
    }
  );
}
await cliFixture(async ({ root: host, invoke, capture, json }) => {
  const spec = requestInputSpec(),
    selected = ['--source', 'orders'],
    commands = [];
  await writeFile(path.join(host, 'orders.json'), JSON.stringify(spec));
  const run = async (args, expected = 0) => {
    const result = await invoke(args);
    assert.equal(result.code, expected, result.stderr);
    commands.push({
      args,
      exitCode: result.code,
      output: result.stdout.trim(),
      diagnostic: diagnostic(result) ?? null
    });
    return result;
  };
  await run(['pull', ...selected]);
  await run(['apply', ...selected]);
  const adopted = await json('.nds-api/baseline/orders/openapi.json');
  const before = await capture();
  await writeFile(path.join(host, 'orders.json'), 'invalid live source');
  await run(['generate', '--preview', ...selected]);
  await run(['generate', ...selected]);
  const after = await capture();
  assert.deepEqual(after, before);
  spec.paths['/multipart'].post.requestBody.content['multipart/form-data'].encoding.meta.headers = {
    'X-Part': { schema: { type: 'string' } }
  };
  await writeFile(path.join(host, 'orders.json'), JSON.stringify(spec));
  await run(['pull', ...selected]);
  const guarded = ['src/api', '.nds-api/baseline', '.nds-api/candidates'],
    priorFailure = await capture(guarded);
  await run(['apply', ...selected], 1);
  const afterFailure = await capture(guarded);
  assert.deepEqual(afterFailure, priorFailure);
  record.cli = {
    commands,
    adoptedFormEncoding: adopted.paths['/form'].post.requestBody.content['application/x-www-form-urlencoded'].encoding,
    before,
    after,
    baselineAndCodeUnchanged: true,
    failedApplyPreservesCandidateAndCode: true
  };
});
const previous = JSON.parse(
  await readFile(path.join(root, 'docs/verification/rebuild-response-media-20261106.json'), 'utf8')
);
const files = [
  ...new Set([
    ...Object.keys(previous.sourceSha256),
    'ae/src/cli/generation/generator-body.js',
    'ae/src/cli/generation/generator-parameters.js',
    'ae/src/cli/generation/generator-input-schema.js',
    'ae/src/cli/generation/generator-input-view.js',
    'ae/src/cli/generation/templates/body.template.ts.txt',
    'ae/src/cli/generation/templates/parameters.template.ts.txt',
    'tests/cli/request-input-v3.test.mjs',
    'tests/cli/request-input-variants-v3.test.mjs',
    'tests/fixtures/cli/generation/request-input-v3.mjs',
    'tests/fixtures/cli/usage/request-input-v3-usage.ts.txt',
    'scripts/verification/contracts/verify-request-input-v3.mjs'
  ])
].sort();
for (const file of files) record.sourceSha256[file] = hash(await readFile(path.join(root, file)));
record.limitations = [
  'Schema-based runtime checks cover serialization shape, not full DTO validation',
  'Cookie parameters/custom multipart part headers/raw urlencoded Blob/ambiguous styles fail explicitly',
  'Only one deterministic request codec is selected; other declared models remain available',
  'No new installable candidate/templ, real browser/Windows/SSR or authenticated backend acceptance'
];
await writeFile(
  path.join(root, 'docs/verification/rebuild-request-input-20261106.json'),
  JSON.stringify(record, null, 2) + '\n'
);
console.log(
  JSON.stringify({
    tests: record.tests.pass,
    requests: record.protocol.requestCount,
    failures: record.protocol.preflightFailures.length,
    sourceHashes: files.length,
    types: record.protocol.types.inferred,
    preserved: record.cli.baselineAndCodeUnchanged
  })
);
