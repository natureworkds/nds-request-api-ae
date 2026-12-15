import { readFileSync } from 'node:fs';
import { validator } from '@exodus/schemasafe';
import { fail, isRecord, escapePointer } from '../../foundation/diagnostics.js';
import { rewriteCustomSchema, createSchemaChecker } from './custom-schemas.js';
import { securityChecker } from './custom-security.js';
import { diagnoseStructure } from './custom-structure.js';
import { customLocations } from './custom-locations.js';

/** @typedef {import('./custom-types.js').CustomDefinition} CustomDefinition */
/** @typedef {import('./custom-types.js').Content} Content */
const definitionSchema = JSON.parse(readFileSync(new URL('./custom-definition.schema.json', import.meta.url), 'utf8'));
const validate = validator(definitionSchema, { includeErrors: true, allErrors: false });
export const customDefinitionProfile = Object.freeze({
  format: 'nds-api',
  definitionVersion: 1,
  converterVersion: '1.0.0',
  schemaSha256: /SHA256 ([a-f0-9]{64})/u.exec(definitionSchema.$comment)?.[1] ?? ''
});
const token = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;
const forbidden =
  /^(authorization|proxy-authorization|cookie|host|accept|content-type|accept-charset|accept-encoding|access-control-request-headers|access-control-request-method|connection|content-length|date|dnt|expect|keep-alive|origin|permissions-policy|referer|te|trailer|transfer-encoding|upgrade|via|sec-.*|proxy-.*)$/iu;

/** @param {unknown} value @param {string} sourceId */
export function convertCustomDefinition(value, sourceId) {
  const detail = { sourceId, stage: 'structure' };
  if (!isRecord(value) || value.ndsApi !== 1)
    fail('CUSTOM_VERSION_UNSUPPORTED', '自定义输入必须声明 ndsApi:1。', detail);
  diagnoseStructure(value, sourceId);
  if (!validate(/** @type {import('@exodus/schemasafe').Json} */ (value))) {
    const error = validate.errors?.[0];
    const pointer = error?.instanceLocation?.replace(/^#/u, '') ?? '';
    const code = error?.keywordLocation?.endsWith('/additionalProperties')
      ? 'CUSTOM_FIELD_UNKNOWN'
      : 'CUSTOM_SCHEMA_UNSUPPORTED';
    fail(code, '自定义定义不满足固定 v1 schema；请检查所指字段的类型、必填项和支持范围。', { ...detail, pointer });
  }
  const definition = /** @type {CustomDefinition} */ (/** @type {unknown} */ (value));
  const schemas = definition.schemas ?? {};
  const schemes = definition.securitySchemes ?? {};
  const checkSchema = createSchemaChecker(schemas, sourceId);
  const checkSecurity = securityChecker(schemes, sourceId);
  checkSecurity(definition.security, '/security');
  for (const [name, schema] of Object.entries(schemas)) checkSchema(schema, `/schemas/${escapePointer(name)}`);
  /** @type {Record<string,unknown>} */
  const canonicalSchemas = Object.create(null);
  for (const [name, schema] of Object.entries(schemas)) canonicalSchemas[name] = rewriteCustomSchema(schema);
  /** @type {Record<string,Record<string,unknown>>} */
  const paths = Object.create(null);
  /** @type {Record<string,{documentId:string,pointer:string,derived?:boolean}>} */
  const locations = Object.create(null);
  const identities = new Set();
  const ids = new Set();
  /** @param {string} code @param {string} message @param {string} pointer @returns {never} */
  const invalid = (code, message, pointer) => fail(code, message, { sourceId, stage: 'semantic', pointer });
  /** @param {Content} content @param {string} pointer */
  function media(content, pointer) {
    const type =
      content.mediaType ??
      (content.kind === 'json'
        ? 'application/json'
        : content.kind === 'text'
          ? 'text/plain'
          : 'application/octet-stream');
    if (content.kind === 'json' && !/^application\/(?:[a-z0-9!#$&^_.+-]+\+)?json$/u.test(type))
      invalid('CUSTOM_MEDIA_CONFLICT', 'JSON kind 必须使用明确的 JSON 媒体类型。', pointer);
    if (content.kind === 'text' && type !== 'text/plain')
      invalid('CUSTOM_MEDIA_CONFLICT', 'text kind 只接受 text/plain。', pointer);
    if (
      content.kind === 'binary' &&
      (!/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/u.test(type) || /(?:json|^text\/|^multipart\/)/u.test(type))
    )
      invalid('CUSTOM_MEDIA_CONFLICT', 'binary kind 需要明确的二进制媒体类型。', pointer);
    if (content.schema) checkSchema(content.schema, `${pointer}/schema`);
    return {
      [type]:
        content.kind === 'json'
          ? { schema: rewriteCustomSchema(content.schema ?? {}) }
          : content.kind === 'text'
            ? { schema: { type: 'string' } }
            : {}
    };
  }
  for (const [identity, operation] of Object.entries(definition.operations)) {
    const pointer = `/operations/${escapePointer(identity)}`;
    const space = identity.indexOf(' ');
    const method = identity.slice(0, space);
    const route = identity.slice(space + 1);
    const segments = route.slice(1).split('/');
    const names = [];
    for (const segment of segments) {
      if (segment === '.' || segment === '..' || /[\\\x00-\x20\x7f?#]/u.test(segment))
        invalid('CUSTOM_OPERATION_INVALID', '路径包含非法段或字符。', pointer);
      if (/[{}]/u.test(segment)) {
        if (!/^\{[A-Za-z_][A-Za-z0-9_]*\}$/u.test(segment))
          invalid('CUSTOM_OPERATION_INVALID', '占位符必须占据完整路径段。', pointer);
        names.push(segment.slice(1, -1));
      }
    }
    if (route.startsWith('//') || new Set(names).size !== names.length)
      invalid('CUSTOM_OPERATION_INVALID', '路径包含重复占位符或协议相对地址。', pointer);
    const normalized = `${method} ${route.replace(/\{[^}]+\}/gu, '{}')}`;
    if (identities.has(normalized))
      invalid('CUSTOM_OPERATION_DUPLICATE', '相同方法下存在仅占位符名称不同的路径。', pointer);
    identities.add(normalized);
    const declared = Object.keys(operation.pathParams ?? {});
    if (declared.length !== names.length || names.some(name => !declared.includes(name)))
      invalid('CUSTOM_PATH_PARAMETER_MISMATCH', 'pathParams 必须与路径占位符一一对应。', `${pointer}/pathParams`);
    if (operation.operationId) {
      if (ids.has(operation.operationId)) invalid('CUSTOM_OPERATION_DUPLICATE', 'operationId 不得重复。', pointer);
      ids.add(operation.operationId);
    }
    checkSecurity(operation.security, `${pointer}/security`);
    /** @type {Record<string,unknown>[]} */
    const parameters = [];
    const headerNames = new Set();
    for (const [name, schema] of Object.entries(operation.pathParams ?? {})) {
      checkSchema(schema, `${pointer}/pathParams/${escapePointer(name)}`);
      parameters.push({
        name,
        in: 'path',
        required: true,
        style: 'simple',
        explode: false,
        schema: rewriteCustomSchema(schema)
      });
    }
    for (const [location, entries] of [
      ['query', operation.query],
      ['header', operation.headers]
    ]) {
      for (const [name, parameter] of Object.entries(
        /** @type {Record<string,import('./custom-types.js').Parameter>|undefined} */ (entries) ?? {}
      )) {
        const paramPointer = `${pointer}/${location === 'header' ? 'headers' : 'query'}/${escapePointer(name)}`;
        if (/[\x00-\x1f\x7f]/u.test(name) || !name)
          invalid('CUSTOM_PARAMETER_UNSUPPORTED', '参数名称无效。', paramPointer);
        if (location === 'header') {
          if (!token.test(name) || forbidden.test(name) || headerNames.has(name.toLowerCase()))
            invalid('CUSTOM_PARAMETER_UNSUPPORTED', '请求头名称被禁止或大小写重复。', paramPointer);
          headerNames.add(name.toLowerCase());
        }
        if (
          Object.values(schemes).some(
            scheme =>
              scheme.type === 'apiKey' &&
              scheme.in === location &&
              String(scheme.name).toLowerCase() === name.toLowerCase()
          )
        )
          invalid('CUSTOM_PARAMETER_UNSUPPORTED', '参数不能重复声明安全 scheme 的 API key。', paramPointer);
        checkSchema(parameter.schema, `${paramPointer}/schema`);
        parameters.push({
          ...parameter,
          name,
          in: location,
          required: parameter.required ?? false,
          style: location === 'query' ? 'form' : 'simple',
          explode: location === 'query',
          schema: rewriteCustomSchema(parameter.schema)
        });
      }
    }
    if (operation.body && (method === 'GET' || method === 'HEAD'))
      invalid('CUSTOM_OPERATION_INVALID', 'GET/HEAD 不能声明 body。', `${pointer}/body`);
    /** @type {Record<string,unknown>} */
    const responses = Object.create(null);
    if (!Object.keys(operation.responses).some(status => /^2\d\d$/u.test(status)))
      invalid('CUSTOM_RESPONSE_MISSING', '至少需要一个精确的 2xx 响应。', `${pointer}/responses`);
    for (const [status, response] of Object.entries(operation.responses)) {
      const responsePointer = `${pointer}/responses/${status}`;
      if ((method === 'HEAD' || ['204', '205', '304'].includes(status)) && response.kind !== 'empty')
        invalid('CUSTOM_MEDIA_CONFLICT', '此方法或状态只能声明 empty 响应。', responsePointer);
      const headers = response.headers ?? {};
      const names = new Set();
      for (const [name, header] of Object.entries(headers)) {
        if (!token.test(name) || names.has(name.toLowerCase()))
          invalid('CUSTOM_PARAMETER_UNSUPPORTED', '响应头名称无效或大小写重复。', responsePointer);
        names.add(name.toLowerCase());
        checkSchema(header.schema, `${responsePointer}/headers/${escapePointer(name)}/schema`);
      }
      responses[status] = {
        description: response.description ?? `HTTP ${status}`,
        ...(Object.keys(headers).length ? { headers: structuredClone(headers) } : {}),
        ...(response.kind === 'empty' ? {} : { content: media(response, responsePointer) })
      };
    }
    /** @type {Record<string,unknown>} */
    const output = { responses };
    for (const key of ['operationId', 'tags', 'summary', 'description', 'deprecated', 'security'])
      if (Object.hasOwn(operation, key)) output[key] = operation[/** @type {keyof typeof operation} */ (key)];
    if (parameters.length) output.parameters = parameters;
    if (operation.body)
      output.requestBody = {
        required: operation.body.required ?? false,
        content: media(operation.body, `${pointer}/body`)
      };
    (paths[route] ??= Object.create(null))[method.toLowerCase()] = output;
    locations[`/paths/${escapePointer(route)}/${method.toLowerCase()}`] = { documentId: `source:${sourceId}`, pointer };
  }
  for (const name of Object.keys(schemas))
    locations[`/components/schemas/${escapePointer(name)}`] = {
      documentId: `source:${sourceId}`,
      pointer: `/schemas/${escapePointer(name)}`
    };
  const canonical = {
    openapi: '3.1.0',
    info: { title: sourceId, version: '1' },
    paths,
    components: { schemas: canonicalSchemas, securitySchemes: structuredClone(schemes) },
    ...(definition.security === undefined ? {} : { security: structuredClone(definition.security) })
  };
  return { canonical, locations: { ...locations, ...customLocations(definition, canonical, sourceId) } };
}
