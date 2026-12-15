import assert from 'node:assert/strict';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { cliFixture, schema, diagnostic } from '../workflow/cli-host-v3.mjs';
const selected = ['--source', 'orders'];
const ok = result => assert.equal(result.code, 0, result.stderr);
export async function e17HistoryEvidence() {
  return cliFixture(async ({ root, config, writeConfig, invoke, json, capture }) => {
    config.sources.splice(1);
    await writeConfig();
    ok(await invoke(['pull', ...selected]));
    const first = await invoke(['diff', ...selected, '--format=json']);
    ok(first);
    assert.equal(JSON.parse(first.stdout).summary.conclusion, 'not-compared');
    assert.equal(JSON.parse(first.stdout).analysis.client, 'not-requested');
    ok(await invoke(['apply', ...selected]));
    const metadataFile = path.join(root, '.nds-api/baseline/orders/meta.json');
    const metadata = await json('.nds-api/baseline/orders/meta.json');
    delete metadata.generationInputs;
    delete metadata.generationInputsSha256;
    await writeFile(metadataFile, JSON.stringify(metadata));
    const adopted = await capture(['.nds-api/baseline']);
    const changed = schema();
    changed.paths['/items'].get.summary = 'New documentation';
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(changed));
    const checked = await invoke(['check', ...selected]);
    ok(checked);
    assert.match(checked.stdout, /naming unknown; config unknown/u);
    ok(await invoke(['pull', ...selected]));
    const preview = await invoke(['diff', ...selected, '--code', '--format=json']);
    ok(preview);
    const report = JSON.parse(preview.stdout);
    assert.equal(report.analysis.api, 'complete');
    assert.equal(report.analysis.client, 'partial');
    assert.equal(report.clientComparison.status, 'complete');
    assert.equal(report.inputs.baseline.generationInputsSha256, null);
    assert.ok(report.analysis.issues.some(issue => issue.code === 'CLIENT_HISTORY_INPUTS_MISSING'));
    assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
    ok(await invoke(['discard', ...selected]));
    ok(await invoke(['generate', ...selected, '--preview']));
    ok(await invoke(['generate', ...selected]));
    assert.deepEqual(await capture(['.nds-api/baseline']), adopted);
    // A half-present pair is corruption, not a historical absence that can be inferred.
    metadata.generationInputsSha256 = '0'.repeat(64);
    await writeFile(metadataFile, JSON.stringify(metadata));
    const invalid = await invoke(['check', ...selected]);
    assert.equal(invalid.code, 1);
    assert.match(diagnostic(invalid).code, /^SNAPSHOT_(?:INPUT_INVALID|INVALID)$/u);
    delete metadata.generationInputsSha256;
    await writeFile(metadataFile, JSON.stringify(metadata));
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    const known = await json('.nds-api/baseline/orders/meta.json');
    assert.ok(known.generationInputs && known.generationInputsSha256);
    changed.paths['/items'].get.summary = 'Next candidate';
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(changed));
    ok(await invoke(['pull', ...selected]));
    const candidate = await json('.nds-api/candidates/orders/meta.json');
    delete candidate.generationInputs;
    delete candidate.generationInputsSha256;
    await writeFile(path.join(root, '.nds-api/candidates/orders/meta.json'), JSON.stringify(candidate));
    const afterAdoption = await capture(['.nds-api/baseline', 'src/api']);
    const missingCandidate = await invoke(['apply', ...selected]);
    assert.equal(missingCandidate.code, 1);
    assert.equal(diagnostic(missingCandidate).code, 'SNAPSHOT_INPUT_INVALID');
    assert.deepEqual(await capture(['.nds-api/baseline', 'src/api']), afterAdoption);
    return {
      firstReport: JSON.parse(first.stdout),
      legacyReport: report,
      checkOutput: checked.stdout,
      halfPresentDiagnostic: diagnostic(invalid),
      missingCandidateDiagnostic: diagnostic(missingCandidate),
      explicitAdoptionRecordsKnownInputs: !!known.generationInputsSha256,
      readOnlyGenerate: true
    };
  });
}
