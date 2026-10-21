// @ts-nocheck
function fail(message) {
  throw new Error(message);
}

function dereference(value, spec) {
  let current = value;
  const seen = new Set();
  while (current?.$ref?.startsWith('#/')) {
    if (seen.has(current.$ref)) fail(`Circular OpenAPI reference: ${current.$ref}`);
    seen.add(current.$ref);
    current = current.$ref
      .slice(2)
      .split('/')
      .map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'))
      .reduce((result, key) => result?.[key], spec);
    if (!current) fail(`Unresolved OpenAPI reference: ${value.$ref}`);
  }
  return current;
}

function validateInternalRefs(spec) {
  const pending = [spec];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object') continue;
    if (typeof value.$ref === 'string' && value.$ref.startsWith('#/')) {
      const target = value.$ref
        .slice(2)
        .split('/')
        .map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'));
      let resolved = spec;
      for (const part of target) resolved = resolved?.[part];
      if (resolved === undefined) fail(`Unresolved OpenAPI reference: ${value.$ref}`);
    }
    for (const child of Object.values(value)) if (child && typeof child === 'object') pending.push(child);
  }
}

function securityContext(spec, operation, operationId) {
  const declared = Object.hasOwn(operation, 'security') || Object.hasOwn(spec, 'security');
  const requirements = Object.hasOwn(operation, 'security') ? operation.security : (spec.security ?? []);
  if (!Array.isArray(requirements)) fail(`${operationId}: security must be an array.`);
  const schemes = spec.components?.securitySchemes ?? {};
  const normalized = requirements.map((requirement, index) => {
    if (!requirement || typeof requirement !== 'object' || Array.isArray(requirement))
      fail(`${operationId}: security requirement ${index + 1} must be an object.`);
    const item = {};
    for (const [name, scopes] of Object.entries(requirement)) {
      if (!Object.hasOwn(schemes, name)) fail(`${operationId}: security scheme "${name}" is not defined.`);
      if (!Array.isArray(scopes) || scopes.some(scope => typeof scope !== 'string'))
        fail(`${operationId}: security scopes for "${name}" must be strings.`);
      item[name] = [...scopes];
    }
    return item;
  });
  const used = new Set(normalized.flatMap(requirement => Object.keys(requirement)));
  const metadata = [...used].map(name => {
    const scheme = schemes[name];
    if (!scheme || !['apiKey', 'http', 'oauth2', 'openIdConnect', 'mutualTLS'].includes(scheme.type))
      fail(`Invalid OpenAPI security scheme: ${name}`);
    return {
      name,
      type: scheme.type,
      ...(scheme.scheme ? { scheme: scheme.scheme } : {}),
      ...(scheme.in ? { in: scheme.in } : {}),
      ...(scheme.name ? { parameterName: scheme.name } : {}),
      ...(scheme.bearerFormat ? { bearerFormat: scheme.bearerFormat } : {})
    };
  });
  return { declared, requirements: normalized, schemes: metadata };
}

export function collectOperations(spec) {
  if (!spec || !/^3\./.test(spec.openapi ?? '')) fail('Only OpenAPI 3.x documents are supported by this generator.');
  if (!spec.info?.title || !spec.info?.version || !spec.paths || typeof spec.paths !== 'object')
    fail('OpenAPI document requires info.title, info.version, and a paths object.');
  validateInternalRefs(spec);
  const found = [];
  const ids = new Set();
  for (const [route, rawPathItem] of Object.entries(spec.paths)) {
    const pathItem = dereference(rawPathItem, spec);
    if (!route.startsWith('/') || !pathItem || typeof pathItem !== 'object')
      fail(`Invalid OpenAPI path item: ${route}`);
    for (const method of ['get', 'head', 'post', 'put', 'delete', 'patch']) {
      const operation = pathItem[method];
      if (!operation) continue;
      const id = operation.operationId;
      if (!id || ids.has(id))
        fail(`Every operation must have a unique operationId (invalid or duplicate: ${id ?? route}).`);
      const parameters = [
        ...new Map(
          [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])].map(rawParameter => {
            const parameter = dereference(rawParameter, spec);
            return [`${parameter.in}:${parameter.name}`, parameter];
          })
        ).values()
      ];
      const declaredPath = new Set(parameters.filter(param => param.in === 'path').map(param => param.name));
      const requiredPath = [...route.matchAll(/\{([^{}]+)\}/g)].map(match => match[1]);
      for (const name of requiredPath) {
        const parameter = parameters.find(item => item.in === 'path' && item.name === name);
        if (!parameter || parameter.required !== true)
          fail(`${id}: path parameter "${name}" must be declared and required.`);
      }
      for (const name of declaredPath)
        if (!requiredPath.includes(name)) fail(`${id}: unexpected path parameter "${name}".`);
      const parameterKeys = new Set();
      for (const parameter of parameters) {
        if (!parameter.name || !['path', 'query', 'header', 'cookie'].includes(parameter.in))
          fail(`${id}: invalid parameter declaration.`);
        if (parameter.in === 'cookie') fail(`${id}: cookie parameters are not supported in browser clients.`);
        const key = `${parameter.in}:${parameter.in === 'header' ? parameter.name.toLowerCase() : parameter.name}`;
        if (parameterKeys.has(key)) fail(`${id}: duplicate parameter ${parameter.in}:${parameter.name}.`);
        parameterKeys.add(key);
      }
      ids.add(id);
      found.push({ route, method, id, operation, pathItem, security: securityContext(spec, operation, id) });
    }
    for (const method of ['options', 'trace', 'connect']) {
      if (pathItem[method])
        fail(
          `${pathItem[method].operationId ?? route}: ${method.toUpperCase()} operations are not supported by the generated HTTP client.`
        );
    }
  }
  if (!found.length) fail('No supported OpenAPI operations found.');
  return found;
}

function dereferenceDeep(value, spec, seen = new Set()) {
  if (!value || typeof value !== 'object') return value;
  if (typeof value.$ref === 'string' && value.$ref.startsWith('#/')) {
    if (seen.has(value.$ref)) return { $ref: value.$ref };
    const next = new Set(seen).add(value.$ref);
    const target = dereference(value, spec);
    return dereferenceDeep(
      { ...target, ...Object.fromEntries(Object.entries(value).filter(([key]) => key !== '$ref')) },
      spec,
      next
    );
  }
  if (Array.isArray(value)) return value.map(item => dereferenceDeep(item, spec, seen));
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, dereferenceDeep(child, spec, seen)]));
}

function normalizedOperations(snapshot) {
  const spec = snapshot.spec;
  return new Map(
    snapshot.operations.map(item => [
      item.operationId,
      {
        path: item.path,
        method: item.method,
        tags: item.tags,
        summary: item.summary,
        pathItemParameters: dereferenceDeep(item.pathItemParameters ?? [], spec),
        parameters: dereferenceDeep(item.parameters, spec),
        requestBody: dereferenceDeep(item.requestBody, spec),
        responses: dereferenceDeep(item.responses, spec),
        security: item.security ?? { declared: false, requirements: [], schemes: [] }
      }
    ])
  );
}

export function reportDiff(before, after) {
  const oldOps = normalizedOperations(before);
  const newOps = normalizedOperations(after);
  const added = [...newOps.keys()].filter(id => !oldOps.has(id));
  const removed = [...oldOps.keys()].filter(id => !newOps.has(id));
  const changed = [...newOps.keys()].filter(
    id => oldOps.has(id) && JSON.stringify(oldOps.get(id)) !== JSON.stringify(newOps.get(id))
  );
  const risks = changed.map(id => operationRisk(oldOps.get(id), newOps.get(id)));
  const riskCounts = [2, 1, 0].map(rank => risks.filter(risk => risk.rank === rank).length);
  riskCounts[0] += removed.length;
  riskCounts[2] += added.length;
  const lines = [
    `OpenAPI 变更：${after.sourceId}`,
    `新增 ${added.length} · 修改 ${changed.length} · 删除 ${removed.length}`,
    `影响级别：破坏性 ${riskCounts[0]} · 需复核 ${riskCounts[1]} · 兼容 ${riskCounts[2]}`
  ];
  for (const id of added) lines.push(`  + ${id}  ${newOps.get(id).method.toUpperCase()} ${newOps.get(id).path}`);
  for (const id of changed)
    lines.push(
      `  ~ ${id}  ${oldOps.get(id).method.toUpperCase()} ${oldOps.get(id).path} → ${newOps.get(id).method.toUpperCase()} ${newOps.get(id).path} · ${operationRisk(oldOps.get(id), newOps.get(id)).label}`
    );
  for (const id of removed)
    lines.push(`  - ${id}  ${oldOps.get(id).method.toUpperCase()} ${oldOps.get(id).path} · 破坏性：接口已移除`);
  if (!added.length && !changed.length && !removed.length) lines.push('  规范与上次快照一致。');
  return lines.join('\n');
}

function operationRisk(before, after) {
  if (before.path !== after.path || before.method !== after.method)
    return { rank: 2, label: '破坏性：接口地址或方法变化' };
  const oldParams = new Map(
    [...(before.pathItemParameters ?? []), ...(before.parameters ?? [])].map(item => [`${item.in}:${item.name}`, item])
  );
  const newParams = new Map(
    [...(after.pathItemParameters ?? []), ...(after.parameters ?? [])].map(item => [`${item.in}:${item.name}`, item])
  );
  for (const [key, oldParam] of oldParams) {
    const newParam = newParams.get(key);
    if (!newParam) return { rank: 2, label: `破坏性：移除了参数 ${key}` };
    if (!oldParam.required && newParam.required) return { rank: 2, label: `破坏性：参数 ${key} 改为必填` };
    const schemaRisk = compareSchema(oldParam.schema, newParam.schema, 'request');
    if (schemaRisk.rank) return { rank: schemaRisk.rank, label: `${schemaRisk.label}：参数 ${key} 的类型或约束变化` };
  }
  for (const [key, parameter] of newParams)
    if (!oldParams.has(key) && parameter.required) return { rank: 2, label: `破坏性：新增必填参数 ${key}` };
  const oldBody = before.requestBody;
  const newBody = after.requestBody;
  if (oldBody && !newBody) return { rank: 2, label: '破坏性：移除了请求体' };
  if (oldBody && newBody) {
    if (!oldBody.required && newBody.required) return { rank: 2, label: '破坏性：请求体改为必填' };
    const bodyRisk = compareMedia(oldBody.content, newBody.content, 'request');
    if (bodyRisk.rank) return bodyRisk;
  }
  for (const [status, response] of Object.entries(before.responses ?? {})) {
    const next = after.responses?.[status];
    if (!next) return { rank: 2, label: `破坏性：移除了响应 ${status}` };
    if (JSON.stringify(response.headers) !== JSON.stringify(next.headers))
      return { rank: 1, label: `需复核：响应 ${status} 的 header 变化` };
    const responseRisk = compareMedia(response.content, next.content, 'response', status);
    if (responseRisk.rank) return responseRisk;
  }
  const oldSecurity = JSON.stringify(before.security ?? { declared: false });
  const newSecurity = JSON.stringify(after.security ?? { declared: false });
  if (oldSecurity !== newSecurity) {
    const wasAnonymous = !before.security?.declared || before.security?.requirements?.length === 0;
    if (wasAnonymous && after.security?.requirements?.some(requirement => Object.keys(requirement).length > 0))
      return { rank: 2, label: '破坏性：新增必需认证' };
    return { rank: 1, label: '需复核：认证要求变化' };
  }
  return { rank: 0, label: '兼容：描述或非必填字段变化' };
}

function compareSchema(before, after, direction, seen = new Set()) {
  if (JSON.stringify(before) === JSON.stringify(after)) return { rank: 0 };
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return { rank: 1, label: '需复核' };
  if (seen.has(before) || seen.has(after)) return { rank: 1, label: '需复核' };
  seen.add(before);
  seen.add(after);
  const oldTypes = new Set(Array.isArray(before.type) ? before.type : before.type ? [before.type] : []);
  const newTypes = new Set(Array.isArray(after.type) ? after.type : after.type ? [after.type] : []);
  if (oldTypes.size && newTypes.size && [...oldTypes].some(type => !newTypes.has(type)))
    return { rank: 2, label: '破坏性' };
  if (
    before.enum &&
    after.enum &&
    before.enum.some(value => !after.enum.some(next => JSON.stringify(next) === JSON.stringify(value)))
  )
    return { rank: 2, label: '破坏性' };
  for (const [minimum, maximum] of [
    ['minimum', 'maximum'],
    ['minLength', 'maxLength'],
    ['minItems', 'maxItems']
  ]) {
    if (before[maximum] !== undefined && after[maximum] !== undefined && after[maximum] < before[maximum])
      return { rank: 2, label: '破坏性' };
    if (before[minimum] !== undefined && after[minimum] !== undefined && after[minimum] > before[minimum])
      return { rank: 2, label: '破坏性' };
  }
  const oldRequired = new Set(before.required ?? []);
  const newRequired = new Set(after.required ?? []);
  if (direction === 'request' && [...newRequired].some(name => !oldRequired.has(name)))
    return { rank: 2, label: '破坏性' };
  if (
    direction === 'response' &&
    Object.keys(before.properties ?? {}).some(name => !Object.hasOwn(after.properties ?? {}, name))
  )
    return { rank: 2, label: '破坏性' };
  for (const [name, oldProperty] of Object.entries(before.properties ?? {})) {
    const nextProperty = after.properties?.[name];
    if (!nextProperty) continue;
    const nested = compareSchema(oldProperty, nextProperty, direction, seen);
    if (nested.rank) return nested;
  }
  return { rank: 1, label: '需复核' };
}

function compareMedia(before = {}, after = {}, direction, status) {
  const label = direction === 'request' ? '请求体' : `响应 ${status}`;
  for (const [mediaType, media] of Object.entries(before)) {
    if (!Object.hasOwn(after, mediaType)) return { rank: 2, label: `破坏性：${label}移除了媒体类型 ${mediaType}` };
    const risk = compareSchema(media?.schema, after[mediaType]?.schema, direction);
    if (risk.rank) return { rank: risk.rank, label: `${risk.label}：${label} 的结构或媒体类型变化` };
    if (JSON.stringify(media) !== JSON.stringify(after[mediaType]))
      return { rank: 1, label: `需复核：${label} 的媒体编码或描述变化` };
  }
  if (Object.keys(before).length !== Object.keys(after).length)
    return { rank: 1, label: `需复核：${label} 新增了媒体类型` };
  return { rank: 0 };
}
