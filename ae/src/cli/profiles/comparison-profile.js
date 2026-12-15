import { sourceHash } from './source-hash.js';
// Rule provenance changes when proof, coverage, context or report policy changes, including local development.
const files = [
  '../comparison/schema-domain.js',
  '../comparison/schema-value.js',
  '../comparison/schema-inclusion.js',
  '../comparison/schema-changes.js',
  '../comparison/contract-contexts.js',
  '../comparison/contract-changes.js',
  '../reports/report-coverage.js',
  '../reports/report-security.js',
  '../reports/report-supplement.js',
  '../reports/client-report.js',
  '../reports/projection-report.js',
  '../snapshots/source-snapshot.js',
  '../workflow/candidate-plan.js',
  '../analysis/client/client-type-analysis.js',
  '../analysis/client/client-type-worker.js',
  '../analysis/client/client-type-program.js',
  '../analysis/client/client-type-shape.js',
  '../analysis/client/client-type-surface.js',
  '../analysis/client/client-type-compare.js',
  '../analysis/client/client-type-http.js',
  '../analysis/client/client-type-probes.js',
  '../reports/client-type-report.js',
  '../reports/report-locations.js',
  './comparison-profile.js',
  '../comparison/comparison-view.js',
  '../comparison/comparison-engine.js',
  '../reports/change-report.js',
  '../reports/report-validation.js'
];
const hash = sourceHash(files);
export const ruleSetVersion = `ae-compat/1.4.0+${hash.slice(0, 16)}`;
