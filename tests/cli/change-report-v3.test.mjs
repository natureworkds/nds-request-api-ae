import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { validateRootConfig } from '../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../ae/src/cli/sources/source-normalize.js';
import { createChangeReport } from '../../ae/src/cli/reports/change-report.js';
import { resolveNames } from '../../ae/src/cli/model/api-names.js';
import { operations } from '../../ae/src/cli/model/api-model.js';

const fixture = await readFile(new URL('../fixtures/cli/generation/openapi-p0-base.yaml', import.meta.url));
async function setup(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds report '));
  const source = validateRootConfig(
    {
      version: 1,
      sources: [
        { id: 'orders', origin: 'backend', output: 'src/api/orders', spec: { type: 'file', path: 'spec.yaml' } }
      ]
    },
    root
  ).sources[0];
  try {
    await writeFile(path.join(root, 'spec.yaml'), fixture);
    const baseline = await loadSource(root, source);
    const mutate = async update => {
      // The native fixture has only internal references; load the original YAML as the editable input.
      const { parseDocumentBytes } = await import('../../ae/src/cli/foundation/document-parser.js');
      const raw = parseDocumentBytes(fixture, { sourceId: source.id });
      update(raw);
      await writeFile(path.join(root, 'spec.yaml'), JSON.stringify(raw));
      return loadSource(root, source);
    };
    await run({ root, source, baseline, mutate });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('first report is not-compared; repeated unchanged report is stable and not a fake adoption', async () =>
  setup(async ({ source, baseline }) => {
    const first = await createChangeReport(null, baseline, source);
    assert.equal(first.summary.conclusion, 'not-compared');
    assert.equal(first.analysis.api, 'not-applicable');
    const same = await createChangeReport(baseline, baseline, source);
    assert.equal(same.analysis.api, 'complete');
    assert.deepEqual(same.summary.counts, { BREAKING: 0, REVIEW: 0, INFO: 0 });
    assert.match(same.profile.engine.artifactSha256, /^[a-f0-9]{64}$/);
    assert.equal(same.profile.engine.version, '1.15.0');
  }));

test('request required and widened response enum have directional BREAKING regardless of native level', async () =>
  setup(async ({ source, baseline, mutate }) => {
    const subject = await mutate(spec => {
      spec.paths['/orders/page'].get.parameters.push({
        in: 'query',
        name: 'tenant',
        required: true,
        schema: { type: 'string' }
      });
      spec.components.schemas.Order.properties.status.enum.push('unknown');
    });
    const report = await createChangeReport(baseline, subject, source);
    assert.ok(
      report.findings.some(
        item => item.ruleId === 'REQUEST_REQUIRED_ADDED' && item.direction === 'request' && item.severity === 'BREAKING'
      )
    );
    assert.ok(
      report.findings.some(
        item =>
          item.ruleId === 'RESPONSE_DOMAIN_WIDENED' && item.direction === 'response' && item.severity === 'BREAKING'
      )
    );
    assert.equal(report.summary.conclusion, 'breaking');
    assert.equal(report.analysis.api, 'complete'); // These concrete deltas are now covered; not a universal schema proof.
    const repeated = await createChangeReport(baseline, subject, source);
    assert.deepEqual(repeated, report); // Fresh native temporary paths cannot enter profile or finding ids.
    const json = JSON.stringify(report);
    assert.ok(!json.includes('nds-api-compare-'));
    assert.ok(!json.includes('revisionSource'));
    assert.ok(
      report.findings.every(item => item.locations.after === null || !item.locations.after.documentId.includes('/'))
    );
  }));

test('metadata, missing security, security tightening and unsupported semantics are never silent', async () =>
  setup(async ({ source, baseline, mutate }) => {
    const subject = await mutate(spec => {
      spec.paths['/orders/page'].get.summary = 'new summary';
      spec.paths['/orders/page'].get.security = [{ bearer: [] }];
      spec.components.securitySchemes = { bearer: { type: 'http', scheme: 'bearer' } };
      spec.components.schemas.Order.properties.name.pattern = '^[A-Z]+$';
      delete spec.paths['/files/{fileId}/download'];
    });
    const report = await createChangeReport(baseline, subject, source);
    assert.ok(report.findings.some(item => item.ruleId === 'SUMMARY_CHANGED' && item.severity === 'INFO'));
    assert.ok(
      report.findings.some(item => item.ruleId === 'SECURITY_METADATA_REVIEW' && item.compatibility === 'unknown')
    );
    assert.ok(report.findings.some(item => item.ruleId === 'OPERATION_REMOVED' && item.severity === 'BREAKING'));
    assert.ok(report.findings.some(item => item.ruleId === 'SCHEMA_SEMANTICS_REVIEW'));
    assert.equal(report.analysis.api, 'partial'); // Specific pattern/unknown-auth gaps, no blanket generic finding.
    const anonymous = await mutate(spec => {
      spec.security = [];
    });
    const required = await mutate(spec => {
      spec.security = [{ bearer: [] }];
      spec.components.securitySchemes = { bearer: { type: 'http', scheme: 'bearer' } };
    });
    assert.ok(
      (await createChangeReport(anonymous, required, source)).findings.some(
        item => item.ruleId === 'SECURITY_TIGHTENED' && item.severity === 'BREAKING'
      )
    );
  }));

test('servers report hierarchy and target/mount alternatives without selecting a runtime route or leaking URL query', async () =>
  setup(async ({ source, baseline, mutate }) => {
    const subject = await mutate(spec => {
      spec.servers = [{ url: 'https://one.invalid/api?secret=do-not-persist' }, { url: 'https://two.invalid/v2' }];
      spec.paths['/orders/page'].servers = [{ url: '/orders' }];
      spec.paths['/orders/page'].get.servers = [
        { url: 'https://{tenant}.invalid/v1', variables: { tenant: { default: 'sample' } } }
      ];
      spec.components.schemas.Order.properties.servers = { type: 'number' };
    });
    const report = await createChangeReport(baseline, subject, source);
    for (const code of [
      'SERVER_ALTERNATIVES',
      'SERVER_OVERRIDE',
      'SERVER_TARGET_VARIATION',
      'SERVER_MOUNT_VARIATION',
      'SERVER_ANALYSIS_PARTIAL'
    ])
      assert.ok(
        report.serverDiagnostics.some(item => item.code === code),
        code
      );
    assert.equal(source.origin, 'backend');
    assert.ok(!JSON.stringify(report).includes('do-not-persist'));
    assert.equal(report.analysis.servers, 'partial');
  }));

test('effective alias can repair a forbidden derived name and excluded operations do not create export collisions', async () =>
  setup(async ({ source, baseline }) => {
    const canonical = structuredClone(baseline.canonical);
    canonical.paths['/orders/page'].get.operationId = 'then';
    const configured = { ...source, operationAliases: { 'GET /orders/page': 'listPage' } };
    const names = resolveNames(operations(canonical, source.id), configured);
    assert.equal(names.effective['GET /orders/page'].operation, 'listPage');
    assert.equal(names.suggestions['GET /orders/page'].operation, 'then');
    const filtered = {
      ...source,
      grouping: { by: 'single', aliases: {} },
      include: { operationIds: ['sameUsingGET'] }
    };
    const small = {
      paths: {
        '/one': { get: { operationId: 'sameUsingGET' } },
        '/two': { get: { operationId: 'sameUsingPOST' } },
        '/ignored': { get: { operationId: 'then' } }
      }
    };
    assert.deepEqual(Object.keys(resolveNames(operations(small, source.id), filtered).effective), ['GET /one']);
  }));
