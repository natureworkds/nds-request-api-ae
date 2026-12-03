import assert from 'node:assert/strict';
import { readFile, writeFile, copyFile, realpath, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profileFile = process.argv[2] ?? 'tests/fixtures/profile-entry-full-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(root, profile.output);
const host = path.resolve(root, process.argv[3] ?? '.workbuddy/dev16-large-20261109');
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
assert.ok(host.startsWith(path.join(root, '.workbuddy') + path.sep));
const read = file => readFile(file, 'utf8');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
let raw, browser, consoleText;
try {
  raw = await read(path.join(base, 'browser/results.json'));
  browser = JSON.parse(raw);
  assert.equal(browser.transport, 'playwright-node');
  consoleText = await read(path.join(base, 'browser/console.json'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  raw = await read(path.join(base, 'browser/run.cli.txt'));
  assert.ok(!raw.includes('### Error'));
  browser = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
  consoleText = await read(path.join(base, 'browser/console.cli.txt'));
}
assert.equal(browser.results.length, 360);
const builds = JSON.parse(await read(path.join(base, 'results.json')));
const network = JSON.parse(await read(path.join(base, 'browser-network.json')));
assert.equal(network.length, 732);
assert.ok(network.every(x => x.status === 200 && ['/api/echo', '/ruoyi/auth/code'].includes(x.path)));
assert.equal(network.filter(x => x.path === '/ruoyi/auth/code').length, 366);
assert.ok(network.filter(x => x.path === '/ruoyi/auth/code').every(x => x.fixture && x.code === 200));
const stat = values => {
  assert.equal(values.length, 30);
  values.sort((a, b) => a - b);
  return { median: (values[14] + values[15]) / 2, p95: values[28], max: values[29] };
};
let candidate;
if (profile.candidate) {
  const prep = JSON.parse(await read(path.join(host, 'prepare.json')));
  const archive = await auditTarball(path.join(host, profile.candidate.tarball), Object.keys(prep.criticalHashes));
  if (profile.candidate.auditAllClientModules)
    assert.deepEqual(
      Object.keys(archive.hashes).sort(),
      archive.files
        .filter(f => /^package\/dist\/client\/.*\.js$/u.test(f))
        .map(f => f.slice(8))
        .sort()
    );
  assert.equal(archive.sha256, profile.candidate.sha256);
  assert.equal(builds.sha256, archive.sha256);
  assert.ok(prep.commands.every(c => c.exitCode === 0));
  const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.equal(installed, prep.installed);
  for (const [f, h] of Object.entries(archive.hashes)) assert.equal(hash(await readFile(path.join(installed, f))), h);
  for (const [f, h] of Object.entries(prep.input)) assert.equal(hash(await readFile(path.join(host, f))), h);
  const cliReports = {};
  for (const source of ['demo', profile.sourceId]) {
    const directory = path.join(host, '.nds-api/reports', source);
    const reports = (await readdir(directory)).filter(file => file.endsWith('.json'));
    assert.equal(reports.length, 1, 'Expected a fresh generation report for ' + source);
    const bytes = await readFile(path.join(directory, reports[0]));
    const { sourceId, analysis, hostImpact, clientComparison } = JSON.parse(bytes);
    assert.equal(sourceId, source);
    cliReports[source] = { sha256: hash(bytes), analysis, hostImpact, clientComparison: clientComparison.status };
  }
  candidate = {
    version: archive.version,
    sha256: archive.sha256,
    criticalHashes: archive.hashes,
    preparation: prep,
    cliReports
  };
}
const summaries = [];
for (const variant of ['static', 'source', 'lazy']) {
  const chunks = builds.results[variant].chunks;
  const gzip = resources =>
    resources.reduce((n, resource) => {
      const chunk = chunks.find(c => '/' + c.file === resource.path);
      assert.ok(chunk, resource.path);
      return n + chunk.gzip;
    }, 0);
  for (const order of [
    ['demo', 'ruoyi'],
    ['ruoyi', 'demo']
  ]) {
    for (const mode of ['cold', 'warm']) {
      const group = browser.results.filter(
        x => x.variant === variant && x.mode === mode && x.order.join() === order.join()
      );
      assert.equal(group.length, 30);
      assert.deepEqual(
        group.map(x => x.sample),
        Array.from({ length: 30 }, (_, i) => i)
      );
      const phaseSizes = [];
      for (const sample of group) {
        assert.equal(sample.calls.length, 2);
        assert.deepEqual(
          sample.calls.map(x => x.source),
          order
        );
        assert.ok(sample.calls.every(x => x.code === 200));
        assert.equal(sample.calls.find(x => x.source === 'demo').label, 'profile');
        assert.ok(sample.resources.every(x => x.decoded > 0 && (mode === 'warm' ? x.transfer === 0 : x.transfer > 0)));
        const initial = new Set(sample.initialResources.map(x => x.path));
        assert.equal(gzip(sample.initialResources), builds.results[variant].initial.gzip);
        const first = sample.phases[0].resources;
        const second = sample.phases[1].resources;
        if (variant === 'lazy' && order[0] === 'demo') {
          const fullChunks = chunks.filter(c => c.modules.some(m => m.includes('/src/api/full/')));
          assert.ok(fullChunks.length > 0);
          assert.ok(fullChunks.every(c => !first.some(r => r.path === '/' + c.file)));
        }
        assert.ok([...initial].every(file => first.some(x => x.path === file)));
        assert.ok(first.every(file => second.some(x => x.path === file.path)));
        const firstPaths = new Set(first.map(x => x.path));
        phaseSizes.push({
          initialGzip: gzip(sample.initialResources),
          firstNewGzip: gzip(first.filter(x => !initial.has(x.path))),
          secondNewGzip: gzip(second.filter(x => !firstPaths.has(x.path)))
        });
      }
      assert.ok(phaseSizes.every(x => JSON.stringify(x) === JSON.stringify(phaseSizes[0])));
      summaries.push({
        variant,
        order,
        mode,
        readyMs: stat(group.map(x => x.readyMs)),
        firstMs: stat(group.map(x => x.calls[0].ms)),
        secondMs: stat(group.map(x => x.calls[1].ms)),
        assetTransferBytes: stat(group.map(x => x.resources.reduce((n, r) => n + r.transfer, 0))),
        ...phaseSizes[0]
      });
    }
  }
}

// Compile the actual complete generated tree and host calls; do not synthesize DTOs.
await copyFile(path.join(root, 'tests/fixtures/profile-entry-full-types-v3.ts.txt'), path.join(host, 'consumer.ts'));
const typeArgs = [
  'node_modules/typescript/bin/tsc',
  '--noEmit',
  '--strict',
  '--skipLibCheck',
  '--target',
  'ES2022',
  '--module',
  'ESNext',
  '--moduleResolution',
  'Bundler',
  '--lib',
  'ES2022,DOM,DOM.Iterable',
  'consumer.ts'
];
const typeOutput = execFileSync(process.execPath, typeArgs, { cwd: host, encoding: 'utf8' });
const spec = JSON.parse(await read(path.join(host, 'openapi.json')));
const count = Object.values(spec.paths).reduce(
  (n, item) =>
    n +
    Object.keys(item).filter(k => ['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'trace'].includes(k))
      .length,
  0
);
assert.equal(count, 313);
const initialSaving = builds.results.source.initial.gzip - builds.results.lazy.initial.gzip;
const screens = Object.fromEntries(
  ['static', 'source', 'lazy'].map(variant => {
    const rows = summaries.filter(x => x.variant === variant && x.mode === 'cold');
    const initialIncrement = builds.results[variant].initial.gzip - builds.results.baseline.initial.gzip;
    const largestFirstSource = Math.max(...rows.map(x => x.firstNewGzip));
    return [
      variant,
      {
        initialIncrement,
        largestFirstSource,
        sizeBudgetMet: initialIncrement <= 32768 && largestFirstSource <= 32768,
        latencyBudgetMet: summaries.filter(x => x.variant === variant).every(x => x.firstMs.p95 <= 500)
      }
    ];
  })
);
const clean = value =>
  value
    .replaceAll(root, '<AE>')
    .replaceAll(path.resolve(root, '../nds-web-templ'), '<TEMPL>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(x => x.trimEnd())
    .join('\n')
    .trimEnd();
const record = {
  version: 1,
  date: profile.date ?? '2026-11-09',
  sha256: builds.sha256,
  ...(candidate ? { candidate } : {}),
  toolchain: builds.toolchain,
  machine: {
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpu: os.cpus()[0]?.model,
    cpuCount: os.cpus().length,
    totalMemory: os.totalmem()
  },
  ua: browser.ua,
  browserTransport: browser.transport ?? 'playwright-cli',
  browserVersion: browser.browserVersion,
  input: {
    paths: Object.keys(spec.paths).length,
    operations: count,
    sha256: hash(await readFile(path.join(host, 'openapi.json'))),
    configSha256: hash(await readFile(path.join(host, 'nds-api.config.json')))
  },
  generated: Object.fromEntries(
    await Promise.all(
      ['full/full.ts', 'full/index.ts', 'demo/demo.ts', 'demo/index.ts', 'factory.ts', 'bind.ts', 'index.ts'].map(
        async file => [file, hash(await readFile(path.join(host, 'src/api', file)))]
      )
    )
  ),
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/profile-entry-v3.mjs',
        'scripts/record-entry-full-v3.mjs',
        ...(profile.candidate ? ['scripts/prepare-alpha8-entry-v3.mjs', 'scripts/run-entry-browser-v3.mjs'] : []),
        'scripts/serve-entry-profile-v3.mjs',
        ...(browser.transport === 'playwright-node'
          ? ['scripts/profile-entry-native-browser-v3.mjs', 'scripts/finish-fixture-v3.mjs']
          : []),
        'tests/fixtures/profile-entry-browser-v3.txt',
        profileFile,
        'tests/fixtures/profile-entry-full-types-v3.ts.txt'
      ].map(async file => [file, hash(await readFile(path.join(root, file)))])
    )
  ),
  production: JSON.parse(clean(JSON.stringify(builds))),
  budget: {
    initialSaving,
    fraction: initialSaving / builds.results.source.initial.gzip,
    requiredBytes: 8192,
    requiredFraction: 0.2,
    lazySizeThresholdMet: initialSaving >= 8192 && initialSaving / builds.results.source.initial.gzip >= 0.2,
    screens
  },
  types: {
    command: ['node', ...typeArgs],
    exitCode: 0,
    stdout: typeOutput,
    scope:
      'strict generated tree plus selected getCode return/withResponse and root/source/dynamic/factory calls; not all 313 request signatures or full loader runtime equivalence'
  },
  summaries,
  samples: browser.results,
  network,
  notVerified: [
    'loader metadata/error/auth/concurrency/retry equivalence',
    'complete production resource pressure/peak/release calibration; separate resource evidence is not this timing run',
    'Other browser versions and platforms beyond this recorded single-browser run',
    'all-operation host usage compatibility; see the actual CLI reports for this run',
    'real authenticated backend performance'
  ],
  policy: 'No SDK source/default/lazy export changes, no CI/publication/push; fixture traffic only.'
};
if (profile.measurementCorrection) {
  const { firstMetrics, browserDist } = profile.measurementCorrection;
  for (const file of [firstMetrics, browserDist]) assert.match(file, /^\.workbuddy\/[a-z0-9-]+\.json$/u);
  const digests = JSON.parse(await read(path.join(root, browserDist)));
  for (const [file, digest] of Object.entries(digests)) {
    assert.match(file, /^(baseline|static|source|lazy)\/[a-zA-Z0-9_./-]+$/u);
    assert.ok(!file.includes('..'));
    const [variant, ...parts] = file.split('/');
    assert.equal(hash(await readFile(path.join(base, variant, 'dist', ...parts))), digest);
  }
  record.measurementCorrection = {
    firstHookMetrics: JSON.parse(await read(path.join(root, firstMetrics))),
    browserDistHashes: digests,
    browserProductionUnchanged: true
  };
}
const evidenceLogs = await Promise.all(
  (profile.evidenceLogs ?? []).map(async file => {
    assert.match(file, /^\.workbuddy\/[a-z0-9-]+\.log$/u);
    return { file, bytes: await readFile(path.join(root, file)) };
  })
);
record.evidenceLogHashes = Object.fromEntries(evidenceLogs.map(x => [x.file, hash(x.bytes)]));
const output = path.join(root, profile.report ?? 'docs/verification/dev16-full-20261109');
assert.ok(output.startsWith(path.join(root, 'docs/verification') + path.sep));
await writeFile(output + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\n' +
      consoleText +
      '\n\nSTRICT TYPE COMMAND\nnode ' +
      typeArgs.join(' ') +
      '\nexit: 0\n' +
      typeOutput +
      '\n\n' +
      evidenceLogs.map(x => x.file + '\n' + x.bytes.toString()).join('\n\n')
  ) + '\n'
);
const rows = summaries
  .map(
    x =>
      `| ${x.variant} | ${x.order.join(' → ')} | ${x.mode} | ${x.firstMs.p95.toFixed(1)} | ${x.secondMs.p95.toFixed(1)} | ${x.initialGzip} | ${x.firstNewGzip} | ${x.secondNewGzip} |`
  )
  .join('\n');
await writeFile(path.join(base, 'summary-table.md'), rows + '\n');
console.log(
  JSON.stringify({ samples: browser.results.length, requests: network.length, budget: record.budget, summaries })
);
