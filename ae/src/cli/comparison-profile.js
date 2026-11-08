import { readFileSync } from 'node:fs';
import { sha256 } from './local-files.js';
import { stableJSON } from './source-normalize.js';
// Rule provenance changes when proof, coverage, context or report policy changes, including local development.
const files = [
  'schema-domain.js',
  'schema-value.js',
  'schema-inclusion.js',
  'schema-changes.js',
  'contract-contexts.js',
  'contract-changes.js',
  'report-coverage.js',
  'report-security.js',
  'report-supplement.js',
  'client-report.js',
  'projection-report.js',
  'source-snapshot.js',
  'candidate-plan.js',
  'client-type-analysis.js',
  'client-type-worker.js',
  'client-type-program.js',
  'client-type-shape.js',
  'client-type-surface.js',
  'client-type-compare.js',
  'client-type-http.js',
  'client-type-probes.js',
  'client-type-report.js',
  'report-locations.js',
  'comparison-profile.js',
  'comparison-view.js',
  'comparison-engine.js',
  'change-report.js',
  'report-validation.js'
];
const hash = sha256(
  stableJSON(
    Object.fromEntries(
      files.map(file => [file, sha256(readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n?/gu, '\n'))])
    )
  )
);
export const ruleSetVersion = `ae-compat/1.4.0+${hash.slice(0, 16)}`;
