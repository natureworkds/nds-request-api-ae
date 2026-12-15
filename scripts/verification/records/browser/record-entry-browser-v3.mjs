import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  base = path.join(root, '.workbuddy/dev16-20261109');
const read = file => readFile(file, 'utf8');
const raw = await read(path.join(base, 'browser/run.cli.txt'));
assert.ok(!raw.includes('### Error'));
const data = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
assert.equal(data.results.length, 180);
const stat = values => {
  values.sort((a, b) => a - b);
  return { median: (values[14] + values[15]) / 2, p95: values[28], max: values[29] };
};
const summaries = [];
for (const variant of ['static', 'source', 'lazy'])
  for (const mode of ['cold', 'warm']) {
    const group = data.results.filter(x => x.variant === variant && x.mode === mode);
    assert.equal(group.length, 30);
    assert.ok(
      group.every(x => x.calls.length === 2 && x.calls.every(c => c.code === 200) && x.calls[0].label === 'profile')
    );
    if (mode === 'warm')
      assert.ok(group.every(x => x.resources.length > 0 && x.resources.every(r => r.transfer === 0 && r.decoded > 0)));
    summaries.push({
      variant,
      mode,
      readyMs: stat(group.map(x => x.readyMs)),
      demoMs: stat(group.map(x => x.calls[0].ms)),
      ruoyiFixtureMs: stat(group.map(x => x.calls[1].ms)),
      assetTransferBytes: stat(group.map(x => x.resources.reduce((n, r) => n + r.transfer, 0)))
    });
  }
const network = JSON.parse(await read(path.join(base, 'browser-network.json')));
assert.equal(network.length, 366);
const before = JSON.parse(await read(path.join(base, 'browser-network-rate-limited.json')));
assert.ok(before.some(x => x.code === 500));
const large = path.join(root, '.workbuddy/dev16-large-20261109');
const spec = JSON.parse(await read(path.join(large, 'openapi.json')));
const operationCount = Object.values(spec.paths).reduce(
  (n, item) =>
    n +
    Object.keys(item).filter(k => ['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'trace'].includes(k))
      .length,
  0
);
assert.equal(operationCount, 313);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328',
  node: process.version,
  ua: data.ua,
  summaries,
  samples: data.results,
  network,
  excludedRealServiceAttempt: before,
  largeSpec: {
    paths: Object.keys(spec.paths).length,
    operations: operationCount,
    inputSha256: hash(await readFile(path.join(large, 'openapi.json'))),
    generatedSha256: hash(await readFile(path.join(large, 'src/api/full/full.ts'))),
    applied: true,
    hostTypecheck: 'HOST_CONFIG_MISSING'
  },
  notVerified: [
    'large production/browser profiles',
    'separate first-source transfer closure',
    'loader types/metadata/errors/auth/concurrency/retry equivalence',
    'production resource profile calibration',
    'minimum/stable browser and cross-platform matrix'
  ]
};
const clean = text =>
  text
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .split('\n')
    .map(x => x.trimEnd())
    .join('\n')
    .trimEnd();
const output = path.join(root, 'docs/verification/dev16-browser-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  output + '.txt',
  clean(
    raw +
      '\n\n' +
      (await read(path.join(base, 'browser/console.cli.txt'))) +
      '\n\nFULL SPEC PULL\n' +
      (await read(path.join(large, 'pull.log'))) +
      '\n\nFULL SPEC APPLY\n' +
      (await read(path.join(large, 'apply.log')))
  ) + '\n'
);
console.log(JSON.stringify({ samples: 180, requests: network.length, largeOperations: operationCount, summaries }));
