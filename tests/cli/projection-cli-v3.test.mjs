import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cliFixture, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { projectionSpec, responseConfig, withProjection } from '../fixtures/cli/generation/projection-generated-v3.mjs';
import { prepareRegeneration } from '../../ae/src/cli/workflow/adoption-plan.js';
import { validateRootConfig } from '../../ae/src/cli/sources/source-config.js';
const select = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);
test('real CLI config-only projection reports actual client and host effects, and generate keeps baseline read-only', () =>
  cliFixture(async f =>
    withProjection(async service => {
      const spec = projectionSpec();
      spec.paths = { '/raw': spec.paths['/raw'] };
      f.config.sources.splice(1);
      await f.writeConfig();
      await writeFile(path.join(f.root, 'orders.json'), JSON.stringify(spec));
      ok(await f.invoke(['pull', ...select]));
      ok(await f.invoke(['apply', ...select]));
      const baseline = await f.capture(['.nds-api/baseline']);
      await writeFile(
        path.join(f.root, 'usage.ts'),
        "import {api} from './src/api';api.orders.checks.raw().then(value=>value.code);\n"
      );
      await writeFile(
        path.join(f.root, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            noEmit: true,
            skipLibCheck: false
          },
          include: ['usage.ts', 'src/**/*.ts']
        })
      );
      f.config.sources[0].response = responseConfig;
      await f.writeConfig();
      const before = await f.capture();
      const prepared = await prepareRegeneration(f.root, validateRootConfig(f.config, f.root), ['orders']);
      try {
        const report = prepared.reports[0];
        assert.equal(report.projection.unit, 'response-views');
        assert.equal(report.projection.viewCount, 1);
        assert.equal(report.projection.views[0].selectedRule, 2);
        assert.deepEqual(report.projection.unusedRules, [0, 1, 3]);
        assert.equal(report.clientComparison.status, 'complete', JSON.stringify(report.analysis.issues));
        assert.ok(
          report.findings.some(finding => finding.evidence?.facet === 'default-data' && finding.severity === 'BREAKING')
        );
        assert.ok(!report.findings.some(finding => finding.evidence?.facet === 'raw-body'));
        assert.equal(report.hostImpact.counts.incompatible, 1);
        assert.deepEqual(await f.capture(), before);
      } finally {
        await rm(prepared.stageRoot, { recursive: true, force: true });
      }
      ok(await f.invoke(['generate', ...select, '--preview']));
      assert.deepEqual(await f.capture(), before);
      ok(await f.invoke(['generate', ...select]));
      assert.deepEqual(await f.capture(['.nds-api/baseline']), baseline);
      const { createGeneratedApi } = await import(pathToFileURL(path.join(f.root, 'src/api/factory.ts')).href);
      assert.equal((await createGeneratedApi(await service.create()).orders.checks.raw()).id, 1);
      const regenerated = await f.capture();
      f.config.sources[0].response = { unwrap: [{ when: { always: true }, path: '/undeclared' }] };
      await f.writeConfig();
      const failed = await f.invoke(['generate', ...select]);
      assert.equal(failed.code, 1);
      assert.equal(diagnostic(failed).code, 'UNWRAP_PATH_NOT_DECLARED');
      assert.deepEqual(await f.capture(), regenerated);
      assert.deepEqual(await f.capture(['.nds-api/baseline']), baseline);
    })
  ));
test('real CLI rejects invalid pointer syntax and duplicate JSON keys before generation', () =>
  cliFixture(async f => {
    f.config.sources[0].response = { unwrap: [{ when: { always: true }, path: '#/data' }] };
    await f.writeConfig();
    const invalid = await f.invoke(['check', ...select]);
    assert.equal(invalid.code, 1);
    assert.equal(diagnostic(invalid).code, 'UNWRAP_RULE_INVALID');
    const raw = await readFile(path.join(f.root, 'nds-api.config.json'), 'utf8');
    await writeFile(path.join(f.root, 'nds-api.config.json'), raw.replace('"#/data"', '"/data", "path": "/other"'));
    const duplicate = await f.invoke(['check', ...select]);
    assert.equal(duplicate.code, 1);
    assert.equal(diagnostic(duplicate).code, 'CUSTOM_JSON_INVALID');
    assert.deepEqual(await f.capture(), {});
  }));
