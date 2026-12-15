import { readFile, mkdtemp, readdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const outputFile = process.argv[2];
if (!outputFile) throw new Error('Usage: node scripts/probe-toolchain.mjs <output.json>');
const require = createRequire(path.join(root, 'ae/package.json'));
const { generate } = await import(pathToFileURL(require.resolve('orval')));
const { parse } = await import(pathToFileURL(require.resolve('yaml')));
const dir = await mkdtemp(path.join(tmpdir(), 'nds-orval-'));
const seen = [];
const spec = parse(await readFile(path.join(root, 'tests/fixtures/cli/generation/openapi-p0-base.yaml'), 'utf8'));
await generate({
  input: { target: spec, validation: true },
  output: {
    target: path.join(dir, 'api.ts'),
    client: () => ({
      client: v => {
        seen.push({
          id: v.operationId,
          props: v.props,
          success: v.response.types.success.map(x => ({ key: x.key, value: x.value, media: x.contentType })),
          errors: v.response.types.errors.map(x => ({ key: x.key, value: x.value })),
          body: v.body.definition
        });
        return {
          implementation: `export type Probe${v.operationName} = ${v.response.definition.success};\n`,
          imports: v.response.imports
        };
      }
    }),
    override: { header: false }
  }
});
assert.equal(seen.length, 2);
assert.ok(seen[0].success[0].value.includes('Envelope'));
assert.equal(seen[1].success[0].value, 'Blob');
const { runOasdiffChangelogFromSpecs } = await import(pathToFileURL(require.resolve('@oasdiff-js/oasdiff-js')));
const revision = structuredClone(spec);
delete revision.paths['/orders/page'];
const diff = await runOasdiffChangelogFromSpecs(spec, revision);
assert.ok(diff.changes.some(x => x.operation === 'GET' || JSON.stringify(x).includes('orders/page')));
const out = {
  node: process.version,
  orval: '8.46.0',
  ky: '2.0.0',
  oasdiffWrapper: '1.0.0',
  oasdiffNative: '1.15.0',
  operations: seen,
  comparison: {
    exitCode: diff.exitCode,
    changes: diff.changes.map(({ id, text, level, operation, path }) => ({ id, text, level, operation, path }))
  },
  files: await readdir(dir),
  scope: 'real Orval and native oasdiff probe; not rebuilt runtime/templ acceptance'
};
await writeFile(outputFile, JSON.stringify(out, null, 2));
await rm(dir, { recursive: true, force: true });
console.log(JSON.stringify(out));
