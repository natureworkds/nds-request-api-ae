import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { sha256 } from './local-files.js';
import { stableJSON } from './source-normalize.js';
const require = createRequire(import.meta.url);
const tool = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const orval = JSON.parse(readFileSync(require.resolve('orval/package.json'), 'utf8'));
const templateFiles = [
  'generated-layout.js',
  'format-config.js',
  'format-paths.js',
  'git-process.js',
  'git-text-policy.js',
  'local-files.js',
  'format-process.js',
  'format-host.js',
  'format-default.js',
  'format-integrity.js',
  'generator.js',
  'generator-shared.js',
  'generator-metadata.js',
  'generator-auth.js',
  'generator-body.js',
  'generator-parameters.js',
  'generator-input-schema.js',
  'generator-input-view.js',
  'generator-idempotency.js',
  'generator-projection.js',
  'unwrap-rules.js',
  'unwrap-schema.js',
  'unwrap-plan.js',
  'generator-responses.js',
  'generator-streams.js',
  'generator-references.js',
  'orval-operation-view.js',
  'api-names.js',
  'operation-names.js',
  'api-model.js',
  'bind.template.ts.txt',
  'invocation.template.ts.txt',
  'stream.template.ts.txt',
  'serialize.template.ts.txt',
  'parameters.template.ts.txt',
  'body.template.ts.txt',
  'projection.template.ts.txt'
];
/** @param {string[]} files */
const sourceHash = files =>
  sha256(
    stableJSON(
      Object.fromEntries(
        files.map(file => [file, sha256(readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n?/gu, '\n'))])
      )
    )
  );
const templateHash = sourceHash(templateFiles);
const normalizerFiles = [
  'source-normalize.js',
  'swagger-locations.js',
  'source-reader.js',
  'source-identity.js',
  'canonicalize.js',
  'operation-ids.js',
  'operation-context.js',
  'validation-paths.js',
  'operation-names.js',
  'api-model.js',
  'source-references.js',
  'schema-walk.js',
  'document-parser.js',
  'custom-definition.js',
  'custom-structure.js',
  'custom-schemas.js',
  'custom-security.js',
  'custom-locations.js',
  'custom-definition.schema.json'
];
// These are actual package/template identities, not an installable-candidate assertion.
export const templateVersion = `ae-template/1.0.0+${templateHash.slice(0, 16)}`;
export const normalizerVersion = `ae-normalize/1.0.0+${sourceHash(normalizerFiles).slice(0, 16)}`;
export const toolVersion = /** @type {string} */ (tool.version);
export const orvalVersion = /** @type {string} */ (orval.version);
/** @param {import('./manifest-types.js').FormatterProfile} formatter @returns {import('./manifest-types.js').GenerationProfile} */
export function generationProfile(formatter) {
  return { toolVersion, orvalVersion, templateVersion, normalizerVersion, formatter };
}
