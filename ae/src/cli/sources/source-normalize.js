import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { validate } from '@scalar/openapi-validator';
import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { createSourceReader } from './source-reader.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { convertCustomDefinition, customDefinitionProfile } from './custom/custom-definition.js';
import { freezeReferences, localReferenceView } from './source-references.js';
import { walkReferences, resolvePointer } from '../model/schema-walk.js';
import { canonicalize } from './canonicalize.js';
import { fillOperationIds } from '../model/operation-ids.js';
import { pathItemValidationView } from './validation-paths.js';
import { swaggerLocations } from './swagger-locations.js';
const require = createRequire(import.meta.url);
const swagger2openapi = require('swagger2openapi');

/** Stable object keys, preserved array order, UTF-8/LF; no clock or absolute paths.
 * @param {unknown} value @returns {string}
 */
export function stableJSON(value) {
  /** @param {unknown} entry @returns {unknown} */
  function sorted(entry) {
    if (Array.isArray(entry)) return entry.map(sorted);
    if (!isRecord(entry)) return entry;
    return Object.fromEntries(
      Object.keys(entry)
        .sort()
        .map(key => [key, sorted(entry[key])])
    );
  }
  return `${JSON.stringify(sorted(value), null, 2)}\n`;
}

/** @param {Record<string,unknown>} input @param {import('./source-config.js').SourceConfig} source */
export async function normalizeInput(input, source) {
  const detail = { sourceId: source.id, stage: 'normalization' };
  const markers = ['swagger', 'openapi', 'ndsApi'].filter(key => Object.hasOwn(input, key));
  if (markers.length !== 1)
    fail('SOURCE_FORMAT_MISMATCH', '输入必须恰好声明 swagger、openapi 或 ndsApi 其中一种格式。', detail);
  const custom = markers[0] === 'ndsApi';
  if ((source.spec.format === 'nds-api' && !custom) || (source.spec.format === 'openapi' && custom))
    fail('SOURCE_FORMAT_MISMATCH', '实际输入与 spec.format 不匹配。', detail);
  if (custom)
    return {
      ...convertCustomDefinition(input, source.id),
      format: 'nds-api',
      adapter: customDefinitionProfile
    };
  if (markers[0] === 'swagger') {
    if (input.swagger !== '2.0') fail('SOURCE_VERSION_UNSUPPORTED', 'Swagger 输入只接受 2.0。', detail);
    let converted;
    try {
      converted = await swagger2openapi.convertObj(structuredClone(input), {
        patch: false,
        warnOnly: false,
        resolve: false
      });
    } catch {
      fail('SOURCE_CONVERSION_FAILED', 'Swagger 2.0 无法安全转换为 OpenAPI 3.0。', detail);
    }
    if (!isRecord(converted.openapi)) fail('SOURCE_CONVERSION_FAILED', '转换器未产生规范对象。', detail);
    return {
      canonical: converted.openapi,
      locations: {},
      format: 'openapi',
      adapter: { format: 'swagger2', converterVersion: '7.0.8' }
    };
  }
  if (typeof input.openapi !== 'string' || !/^3\.(0|1)\.\d+$/u.test(input.openapi))
    fail('SOURCE_VERSION_UNSUPPORTED', 'OpenAPI 输入只接受 3.0.x 或 3.1.x。', detail);
  return {
    canonical: structuredClone(input),
    locations: {},
    format: 'openapi',
    adapter: { format: 'openapi', version: input.openapi }
  };
}

/** @param {string} root @param {import('./source-config.js').SourceConfig} source @param {NodeJS.ProcessEnv} [environment] */
export async function loadSource(root, source, environment = process.env) {
  const reader = await createSourceReader(root, source, environment);
  try {
    const initial = await reader.read(reader.rootUri);
    let input = parseDocumentBytes(initial.bytes, { sourceId: source.id });
    if (Object.hasOwn(input, 'ndsApi'))
      input = parseDocumentBytes(initial.bytes, { sourceId: source.id, jsonOnly: true });
    let preconverted;
    if (input.swagger === '2.0') {
      preconverted = await freezeReferences(input, reader, initial, source.id);
      input = await localReferenceView(preconverted.canonical, source.id);
    }
    const normalized = await normalizeInput(input, source);
    if (
      !validate(pathItemValidationView(normalized.canonical, source.id, false), {
        checkPathParameters: false,
        checkCookieParameters: false
      }).valid
    )
      fail('SOURCE_OPENAPI_INVALID', '输入规范未通过标准结构校验；尚未读取外部引用。', {
        sourceId: source.id,
        stage: 'validation'
      });
    const frozen = preconverted
      ? {
          ...preconverted,
          canonical: normalized.canonical,
          locations: swaggerLocations(input, normalized.canonical, preconverted.locations)
        }
      : await freezeReferences(normalized.canonical, reader, initial, source.id);
    if (preconverted)
      await walkReferences(
        frozen.canonical,
        (node, pointer) => {
          if (typeof node.$ref !== 'string') return;
          if (!node.$ref.startsWith('#') || resolvePointer(frozen.canonical, node.$ref) === undefined)
            fail('SOURCE_CONVERSION_FAILED', 'Swagger 转换后包含未解析引用。', { sourceId: source.id, pointer });
          node.$ref = `urn:nds-api:source:${source.id}${node.$ref}`;
        },
        initial.uri
      );
    const local = await localReferenceView(pathItemValidationView(frozen.canonical, source.id, true), source.id);
    const outcome = validate(local, { checkPathParameters: false, checkCookieParameters: false });
    const errorPath = outcome.errors?.[0]?.path;
    if (!outcome.valid)
      fail('SOURCE_OPENAPI_INVALID', '规范未通过固定版本的 OpenAPI 标准校验。', {
        sourceId: source.id,
        stage: 'validation',
        pointer: Array.isArray(errorPath) ? '/' + errorPath.map(escapePointer).join('/') : (errorPath ?? '')
      });
    const identities = fillOperationIds(frozen.canonical, { ...frozen.locations, ...normalized.locations }, source.id);
    const stable = canonicalize(identities.canonical, identities.locations, source.id);
    if (
      !validate(await localReferenceView(pathItemValidationView(stable.canonical, source.id, true), source.id), {
        checkPathParameters: false,
        checkCookieParameters: false
      }).valid
    )
      fail('SOURCE_NORMALIZATION_INVALID', '无序集合规范化后的规范未通过校验，停止采用。', {
        sourceId: source.id,
        stage: 'normalization'
      });
    const bytes = stableJSON(stable.canonical);
    return {
      canonical: stable.canonical,
      specSha256: createHash('sha256').update(bytes).digest('hex'),
      sourceSha256: initial.sha256,
      format: normalized.format,
      adapter: normalized.adapter,
      locations: stable.locations,
      canonicalization: { profile: stable.profile, skippedCollections: stable.skippedCollections },
      operationIds: { profile: identities.profile, derived: identities.derived },
      dependencies: frozen.dependencies,
      referenceProfile: frozen.referenceProfile,
      raw: initial.bytes
    };
  } finally {
    reader.close();
  }
}
