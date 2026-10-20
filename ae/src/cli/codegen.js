// @ts-nocheck
function property(name) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

function resolveRef(ref, spec) {
  if (!ref.startsWith('#/')) return undefined;
  return ref
    .slice(2)
    .split('/')
    .map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((value, key) => value?.[key], spec);
}

function dereference(value, spec) {
  let current = value;
  const seen = new Set();
  while (current?.$ref?.startsWith('#/')) {
    if (seen.has(current.$ref)) return {};
    seen.add(current.$ref);
    current = resolveRef(current.$ref, spec);
  }
  return current ?? {};
}

function schemaType(schema, spec, seen = new Set()) {
  if (!schema || typeof schema !== 'object') return 'unknown';
  if (schema.$ref) {
    if (seen.has(schema.$ref)) return 'unknown';
    const resolved = resolveRef(schema.$ref, spec);
    if (!resolved) return 'unknown';
    const next = new Set(seen);
    next.add(schema.$ref);
    return schemaType(resolved, spec, next);
  }
  if (schema.enum?.length) return schema.enum.map(value => JSON.stringify(value)).join(' | ');
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.oneOf?.length || schema.anyOf?.length)
    return (schema.oneOf ?? schema.anyOf).map(item => schemaType(item, spec, seen)).join(' | ');
  if (schema.allOf?.length) return schema.allOf.map(item => schemaType(item, spec, seen)).join(' & ');
  const type = Array.isArray(schema.type) ? schema.type.filter(item => item !== 'null') : [schema.type];
  const names = type.filter(Boolean).map(item => {
    if (item === 'string') return schema.format === 'binary' || schema.format === 'byte' ? 'Blob' : 'string';
    if (item === 'integer' || item === 'number') return 'number';
    if (item === 'boolean') return 'boolean';
    if (item === 'array') return `Array<${schemaType(schema.items, spec, seen)}>`;
    if (item === 'object' || schema.properties || schema.additionalProperties) {
      const properties = Object.entries(schema.properties ?? {}).map(
        ([key, child]) =>
          `${property(key)}${schema.required?.includes(key) ? '' : '?'}: ${schemaType(child, spec, seen)}`
      );
      if (schema.additionalProperties)
        properties.push(
          `[key: string]: ${schema.additionalProperties === true ? 'unknown' : schemaType(schema.additionalProperties, spec, seen)}`
        );
      return `{ ${properties.join('; ')} }`;
    }
    return 'unknown';
  });
  if (!names.length) return schema.nullable ? 'unknown | null' : 'unknown';
  return [
    ...new Set([
      ...names,
      ...(schema.nullable || (Array.isArray(schema.type) && schema.type.includes('null')) ? ['null'] : [])
    ])
  ].join(' | ');
}

function requestBodySchema(operation) {
  const content = operation.requestBody?.content ?? {};
  const [contentType, media] = Object.entries(content)[0] ?? [];
  return { required: operation.requestBody?.required === true, schema: media?.schema, contentType };
}

function bodyExpression(contentType) {
  if (contentType === 'multipart/form-data') {
    return `(() => { const form = new FormData(); for (const [key, value] of Object.entries(args.body ?? {})) { if (value === undefined || value === null) continue; form.append(key, typeof Blob !== 'undefined' && value instanceof Blob ? value : String(value)); } return form; })()`;
  }
  if (contentType === 'application/x-www-form-urlencoded') {
    return `new URLSearchParams(Object.entries(args.body ?? {}).filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => [key, String(value)] as [string, string]))`;
  }
  return 'args.body';
}

function responseShape(operation, spec) {
  const response = dereference(
    Object.entries(operation.responses ?? {}).find(([status]) => /^2\d\d$|^2XX$/i.test(status))?.[1],
    spec
  );
  const [contentType, media] = Object.entries(response?.content ?? {})[0] ?? [];
  const documentedSchema = media?.schema;
  const resolvedSchema = dereference(documentedSchema, spec);
  const isRowsEnvelope = Object.hasOwn(resolvedSchema.properties ?? {}, 'rows');
  const isBusinessEnvelope =
    Object.hasOwn(resolvedSchema.properties ?? {}, 'code') && Object.hasOwn(resolvedSchema.properties ?? {}, 'data');
  const schema = isBusinessEnvelope && !isRowsEnvelope ? resolvedSchema.properties.data : documentedSchema;
  const isBinary =
    contentType === 'application/octet-stream' || contentType?.startsWith('image/') || schema?.format === 'binary';
  const isText = contentType?.startsWith('text/') && !isBinary;
  return { type: schemaType(schema, spec), responseType: isBinary ? 'blob' : isText ? 'text' : undefined };
}

function renderQuerySerializer(parameters, queryNames) {
  const definitions = parameters
    .filter(item => queryNames.includes(item.name))
    .map(item => ({
      name: item.name,
      style: item.style ?? 'form',
      explode: item.explode ?? (item.style === 'form' || item.style === undefined),
      delimiter: item.style === 'spaceDelimited' ? ' ' : item.style === 'pipeDelimited' ? '|' : ','
    }));
  return `serializeParams: params => { const search = new URLSearchParams(); for (const spec of ${JSON.stringify(definitions)}) { const value = params[spec.name]; if (value === undefined || value === null) continue; if (Array.isArray(value)) { if (spec.explode) for (const item of value) search.append(spec.name, String(item)); else search.append(spec.name, value.map(String).join(spec.delimiter)); } else if (typeof value === 'object') { const entries = Object.entries(value); if (spec.style === 'deepObject') for (const [key, item] of entries) search.append(spec.name + '[' + key + ']', String(item)); else if (spec.explode) for (const [key, item] of entries) search.append(key, String(item)); else search.append(spec.name, entries.map(([key, item]) => key + spec.delimiter + String(item)).join(spec.delimiter)); } else search.append(spec.name, String(value)); } return search; },`;
}

function operationShape(item, spec) {
  const parameters = [
    ...new Map(
      [...(item.pathItem?.parameters ?? []), ...(item.operation.parameters ?? [])].map(rawParam => {
        const param = dereference(rawParam, spec);
        return [`${param.in}:${param.name}`, param];
      })
    ).values()
  ];
  const operation = { ...item.operation, requestBody: dereference(item.operation.requestBody, spec) };
  const body = requestBodySchema(operation);
  return {
    parameters,
    path: parameters.filter(param => param.in === 'path'),
    query: parameters.filter(param => param.in === 'query'),
    headers: parameters.filter(param => param.in === 'header'),
    body,
    response: responseShape(operation, spec)
  };
}

export function renderClient(sourceId, ops, spec) {
  const groups = new Map();
  for (const item of ops) {
    const groupName = item.operation.tags?.[0] ?? 'default';
    const methodName = item.id.replace(/[^\w$]/g, '_');
    if (!groups.has(groupName)) groups.set(groupName, new Map());
    if (groups.get(groupName).has(methodName))
      throw new Error(`Generated function name collision: ${groupName}.${methodName}`);
    groups.get(groupName).set(methodName, { item, shape: operationShape(item, spec) });
  }
  const factoryName = sourceId.replace(/[^\w$]/g, '_').replace(/(^|_)([a-z])/g, (_match, _sep, c) => c.toUpperCase());
  const out = [
    '/* Generated by nds-request-api-ae. Edit the OpenAPI source, then run generate again. */',
    "import { createGeneratedClient } from 'quasar-app-extension-nds-request-api/generated';",
    "import type { NdsAPI } from 'quasar-app-extension-nds-request-api';",
    'export interface GeneratedApiConfig { sourceId?: string; origin: string; basePath?: string }',
    `export function create${factoryName}Api(api: NdsAPI, config: GeneratedApiConfig) {`,
    `  const client = createGeneratedClient(api, { sourceId: config.sourceId ?? ${JSON.stringify(sourceId)}, origin: config.origin, ...(config.basePath ? { basePath: config.basePath } : {}) });`,
    '  return {'
  ];
  for (const [groupName, funcs] of groups) {
    out.push(`    ${JSON.stringify(groupName)}: {`);
    for (const [methodName, { item, shape }] of funcs) {
      const params = [...shape.path, ...shape.query, ...shape.headers];
      const properties = params.map(
        param => `${property(param.name)}${param.required ? '' : '?'}: ${schemaType(param.schema, spec)}`
      );
      if (item.operation.requestBody)
        properties.push(`body${shape.body.required ? '' : '?'}: ${schemaType(shape.body.schema, spec)}`);
      properties.push(
        'headers?: HeadersInit',
        'signal?: AbortSignal',
        'timeout?: number',
        "retry?: import('quasar-app-extension-nds-request-api').RetryOptions",
        "auth?: import('quasar-app-extension-nds-request-api').AuthProvider | 'none'"
      );
      const argType = `{ ${properties.join('; ')} }`;
      const pathParams = shape.path
        .map(param => `${JSON.stringify(param.name)}: String(args[${JSON.stringify(param.name)}])`)
        .join(', ');
      const query = shape.query
        .map(param => `${JSON.stringify(param.name)}: args[${JSON.stringify(param.name)}]`)
        .join(', ');
      const setHeaders = shape.headers
        .map(param => `headers.set(${JSON.stringify(param.name)}, String(args[${JSON.stringify(param.name)}]));`)
        .join(' ');
      out.push(
        `      ${JSON.stringify(methodName)}: client.group(${JSON.stringify(groupName)}).define<${argType}, ${shape.response.type}>({ operationId: ${JSON.stringify(item.id)}, method: ${JSON.stringify(item.method)}, path: ${JSON.stringify(item.route)} }, args => ({`
      );
      out.push(`        pathParams: { ${pathParams} },`);
      if (shape.query.length)
        out.push(
          `        params: { ${query} }, ${renderQuerySerializer(
            shape.query,
            shape.query.map(param => param.name)
          )}`
        );
      if (item.operation.requestBody) out.push(`        data: ${bodyExpression(shape.body.contentType)},`);
      if (shape.headers.length)
        out.push(
          `        headers: (() => { const headers = new Headers(args.headers); ${setHeaders} return headers; })(),`
        );
      else out.push('        ...(args.headers ? { headers: args.headers } : {}),');
      if (shape.response.responseType)
        out.push(`        responseType: ${JSON.stringify(shape.response.responseType)},`);
      out.push(
        '        ...(args.signal ? { signal: args.signal } : {}), ...(args.timeout ? { timeout: args.timeout } : {}), ...(args.retry ? { retry: args.retry } : {}), ...(args.auth ? { auth: args.auth } : {})'
      );
      out.push('      })),');
    }
    out.push('    },');
  }
  out.push('  };', '}');
  return `${out.join('\n')}\n`;
}
