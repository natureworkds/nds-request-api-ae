import assert from 'node:assert/strict';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const base = path.join(root, '.workbuddy/dev16-full-isolated-20261109');
const host = path.join(root, '.workbuddy/dev16-large-20261109');
const read = file => readFile(file, 'utf8');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const raw = await read(path.join(base, 'browser/run.cli.txt'));
assert.ok(!raw.includes('### Error'));
const browser = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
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
      const phaseSizes = [];
      for (const sample of group) {
        assert.equal(sample.calls.length, 2);
        assert.deepEqual(
          sample.calls.map(x => x.source),
          order
        );
        assert.ok(sample.calls.every(x => x.code === 200));
        assert.equal(sample.calls.find(x => x.source === 'demo').label, 'profile');
        if (mode === 'warm') assert.ok(sample.resources.every(x => x.transfer === 0 && x.decoded > 0));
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
        latencyBudgetMet: rows.every(x => x.firstMs.p95 <= 500)
      }
    ];
  })
);
assert.ok(screens.source.sizeBudgetMet && screens.source.latencyBudgetMet);
assert.equal(screens.lazy.sizeBudgetMet, false);
const clean = value =>
  value
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(x => x.trimEnd())
    .join('\n')
    .trimEnd();
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: builds.sha256,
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
        'scripts/serve-entry-profile-v3.mjs',
        'tests/fixtures/profile-entry-browser-v3.txt',
        'tests/fixtures/profile-entry-full-v3.json',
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
    'production resource pressure/peak/release calibration',
    'minimum/stable browser and Windows matrix',
    'all-operation host usage compatibility; CLI still reports CLIENT_TYPE_PROBE_LIMIT and missing host config',
    'real authenticated backend performance'
  ],
  policy: 'No SDK source/default/lazy export changes, no CI/publication/push; fixture traffic only.'
};
assert.equal(record.budget.lazySizeThresholdMet, false);
const output = path.join(root, 'docs/verification/dev16-full-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\n' +
      (await read(path.join(base, 'browser/console.cli.txt'))) +
      '\n\nSTRICT TYPE COMMAND\nnode ' +
      typeArgs.join(' ') +
      '\nexit: 0\n' +
      typeOutput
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
