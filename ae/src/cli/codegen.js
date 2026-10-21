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
  const mediaTypes = Object.entries(content).map(([contentType, media]) => ({ contentType, schema: media?.schema }));
  return { required: operation.requestBody?.required === true, mediaTypes };
}

function generatedBodyHelper() {
  return `function ndsSerializeGeneratedBody(value: unknown, contentType: string): BodyInit {
  if (contentType === 'multipart/form-data') {
    const form = new FormData();
    for (const [key, raw] of Object.entries((value ?? {}) as Record<string, unknown>)) {
      if (raw === undefined || raw === null) continue;
      for (const item of Array.isArray(raw) ? raw : [raw]) {
        if (item === undefined || item === null) continue;
        form.append(key, typeof Blob !== 'undefined' && item instanceof Blob ? item : typeof item === 'object' ? JSON.stringify(item) : String(item));
      }
    }
    return form;
  }
  if (contentType === 'application/x-www-form-urlencoded') {
    const form = new URLSearchParams();
    for (const [key, raw] of Object.entries((value ?? {}) as Record<string, unknown>)) {
      if (raw === undefined || raw === null) continue;
      for (const item of Array.isArray(raw) ? raw : [raw]) form.append(key, typeof item === 'object' ? JSON.stringify(item) : String(item));
    }
    return form;
  }
  if (contentType === 'application/octet-stream' || contentType.startsWith('image/')) {
    if (typeof value === 'string' || value instanceof Blob || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value as BodyInit;
    throw new TypeError('Binary OpenAPI request body must be a Blob, buffer, or string.');
  }
  if (typeof value === 'string' || value instanceof Blob || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value as BodyInit;
  return typeof value === 'string' || value instanceof Blob ? value : JSON.stringify(value);
}`;
}

function responseShape(operation, spec) {
  const response = dereference(
    Object.entries(operation.responses ?? {}).find(([status]) => /^2\d\d$|^2XX$/i.test(status))?.[1],
    spec
  );
  const mediaTypes = Object.entries(response?.content ?? {});
  const shapes = mediaTypes.map(([contentType, media]) => {
    const documentedSchema = media?.schema;
    const resolvedSchema = dereference(documentedSchema, spec);
    const isRowsEnvelope = Object.hasOwn(resolvedSchema.properties ?? {}, 'rows');
    const isBusinessEnvelope =
      Object.hasOwn(resolvedSchema.properties ?? {}, 'code') && Object.hasOwn(resolvedSchema.properties ?? {}, 'data');
    const schema = isBusinessEnvelope && !isRowsEnvelope ? resolvedSchema.properties.data : documentedSchema;
    const isBinary =
      contentType === 'application/octet-stream' || contentType.startsWith('image/') || schema?.format === 'binary';
    const isText = contentType.startsWith('text/') || contentType === 'application/xml' || contentType.endsWith('+xml');
    return {
      type: schemaType(schema, spec),
      responseType: contentType === '*/*' ? 'auto' : isBinary ? 'blob' : isText ? 'text' : 'json'
    };
  });
  const responseType = new Set(shapes.map(shape => shape.responseType));
  return {
    type: [...new Set(shapes.map(shape => shape.type))].join(' | ') || 'unknown',
    responseType: responseType.size > 1 ? 'auto' : [...responseType][0] === 'json' ? undefined : [...responseType][0]
  };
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
    response: responseShape(operation, spec),
    security: item.operation.security ?? { declared: false, requirements: [], schemes: [] }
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
  if (ops.some(item => item.operation.requestBody)) out.splice(3, 0, generatedBodyHelper());
  for (const [groupName, funcs] of groups) {
    out.push(`    ${JSON.stringify(groupName)}: {`);
    for (const [methodName, { item, shape }] of funcs) {
      const params = [...shape.path, ...shape.query, ...shape.headers];
      const properties = params.map(
        param => `${property(param.name)}${param.required ? '' : '?'}: ${schemaType(param.schema, spec)}`
      );
      if (item.operation.requestBody) {
        const contentTypes = shape.body.mediaTypes.map(media => media.contentType);
        const bodyTypes = shape.body.mediaTypes.map(media => schemaType(media.schema, spec));
        properties.push(`contentType?: ${contentTypes.map(JSON.stringify).join(' | ')}`);
        properties.push(`body${shape.body.required ? '' : '?'}: ${[...new Set(bodyTypes)].join(' | ') || 'unknown'}`);
      }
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
      out.push(`        securityContext: ${JSON.stringify(shape.security)},`);
      out.push(`        pathParams: { ${pathParams} },`);
      if (shape.query.length)
        out.push(
          `        params: { ${query} }, ${renderQuerySerializer(
            shape.query,
            shape.query.map(param => param.name)
          )}`
        );
      if (item.operation.requestBody) {
        const allowedTypes = shape.body.mediaTypes.map(media => media.contentType);
        const defaultType = allowedTypes[0];
        out.push(
          `        ...(() => { const headers = new Headers(args.headers); ${setHeaders} if (args.body === undefined) return { headers }; const contentType = args.contentType ?? ${JSON.stringify(defaultType)}; if (![${allowedTypes.map(JSON.stringify).join(', ')}].includes(contentType)) throw new TypeError('Unsupported OpenAPI request content type: ' + contentType); if (contentType !== 'multipart/form-data') headers.set('content-type', contentType); const bodyOptions = /(?:^|\\/)json$|\\+json$/.test(contentType) ? { data: args.body } : { body: ndsSerializeGeneratedBody(args.body, contentType) }; return { ...bodyOptions, headers }; })(),`
        );
      }
      if (!item.operation.requestBody) {
        if (shape.headers.length)
          out.push(
            `        headers: (() => { const headers = new Headers(args.headers); ${setHeaders} return headers; })(),`
          );
        else out.push('        ...(args.headers ? { headers: args.headers } : {}),');
      }
      if (shape.response.responseType)
        out.push(`        responseType: ${JSON.stringify(shape.response.responseType)},`);
      out.push(
        `        ...(args.signal ? { signal: args.signal } : {}), ...(args.timeout ? { timeout: args.timeout } : {}), ...(args.retry ? { retry: args.retry } : {}), ...(args.auth !== undefined ? { auth: args.auth } : ${shape.security.declared && shape.security.requirements.length === 0 ? "{ auth: 'none' }" : '{}'})`
      );
      out.push('      })),');
    }
    out.push('    },');
  }
  out.push('  };', '}');
  return `${out.join('\n')}\n`;
}
