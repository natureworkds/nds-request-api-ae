import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { sourceHash } from './source-hash.js';
const require = createRequire(import.meta.url);
const tool = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));
const orval = JSON.parse(readFileSync(require.resolve('orval/package.json'), 'utf8'));
const templateFiles = [
  '../model/generated-layout.js',
  '../format/format-config.js',
  '../format/format-paths.js',
  '../format/git-process.js',
  '../format/git-text-policy.js',
  '../foundation/local-files.js',
  '../format/format-process.js',
  '../format/format-host.js',
  '../format/format-default.js',
  '../format/format-integrity.js',
  '../generation/generator.js',
  '../generation/generator-shared.js',
  '../generation/generator-metadata.js',
  '../generation/generator-auth.js',
  '../generation/generator-body.js',
  '../generation/generator-parameters.js',
  '../generation/generator-input-schema.js',
  '../generation/generator-input-view.js',
  '../generation/generator-idempotency.js',
  '../generation/generator-projection.js',
  '../projection/unwrap-rules.js',
  '../projection/unwrap-schema.js',
  '../projection/unwrap-plan.js',
  '../generation/generator-responses.js',
  '../generation/generator-streams.js',
  '../generation/generator-references.js',
  '../generation/orval-operation-view.js',
  '../model/api-names.js',
  '../model/operation-names.js',
  '../model/api-model.js',
  '../generation/templates/bind.template.ts.txt',
  '../generation/templates/invocation.template.ts.txt',
  '../generation/templates/stream.template.ts.txt',
  '../generation/templates/serialize.template.ts.txt',
  '../generation/templates/parameters.template.ts.txt',
  '../generation/templates/body.template.ts.txt',
  '../generation/templates/projection.template.ts.txt'
];
const templateHash = sourceHash(templateFiles);
const normalizerFiles = [
  '../sources/source-normalize.js',
  '../sources/swagger-locations.js',
  '../sources/source-reader.js',
  '../model/source-identity.js',
  '../sources/canonicalize.js',
  '../model/operation-ids.js',
  '../model/operation-context.js',
  '../sources/validation-paths.js',
  '../model/operation-names.js',
  '../model/api-model.js',
  '../sources/source-references.js',
  '../model/schema-walk.js',
  '../foundation/document-parser.js',
  '../sources/custom/custom-definition.js',
  '../sources/custom/custom-structure.js',
  '../sources/custom/custom-schemas.js',
  '../sources/custom/custom-security.js',
  '../sources/custom/custom-locations.js',
  '../sources/custom/custom-definition.schema.json'
];
// These are actual package/template identities, not an installable-candidate assertion.
export const templateVersion = `ae-template/1.0.0+${templateHash.slice(0, 16)}`;
export const normalizerVersion = `ae-normalize/1.0.0+${sourceHash(normalizerFiles).slice(0, 16)}`;
export const toolVersion = /** @type {string} */ (tool.version);
export const orvalVersion = /** @type {string} */ (orval.version);
/** @param {import('../snapshots/manifest-types.js').FormatterProfile} formatter @returns {import('../snapshots/manifest-types.js').GenerationProfile} */
export function generationProfile(formatter) {
  return { toolVersion, orvalVersion, templateVersion, normalizerVersion, formatter };
}
