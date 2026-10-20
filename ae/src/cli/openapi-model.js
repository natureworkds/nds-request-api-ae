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
      found.push({ route, method, id, operation, pathItem });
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

function normalizedOperations(snapshot) {
  return new Map(
    snapshot.operations.map(item => [
      item.operationId,
      {
        path: item.path,
        method: item.method,
        tags: item.tags,
        summary: item.summary,
        pathItemParameters: item.pathItemParameters ?? [],
        parameters: item.parameters,
        requestBody: item.requestBody,
        responses: item.responses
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
  const lines = [
    `OpenAPI 变更：${after.sourceId}`,
    `新增 ${added.length} · 修改 ${changed.length} · 删除 ${removed.length}`
  ];
  for (const id of added) lines.push(`  + ${id}  ${newOps.get(id).method.toUpperCase()} ${newOps.get(id).path}`);
  for (const id of changed)
    lines.push(
      `  ~ ${id}  ${oldOps.get(id).method.toUpperCase()} ${oldOps.get(id).path} → ${newOps.get(id).method.toUpperCase()} ${newOps.get(id).path}`
    );
  for (const id of removed) lines.push(`  - ${id}  ${oldOps.get(id).method.toUpperCase()} ${oldOps.get(id).path}`);
  if (!added.length && !changed.length && !removed.length) lines.push('  规范与上次快照一致。');
  return lines.join('\n');
}
