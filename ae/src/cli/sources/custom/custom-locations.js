import { escapePointer, isRecord } from '../../foundation/diagnostics.js';

/** @typedef {{documentId:string,pointer:string,derived?:boolean}} Location */
/** Record original authoring pointers, including fields whose OpenAPI containers are derived.
 * @param {import('./custom-types.js').CustomDefinition} definition
 * @param {Record<string,unknown>} canonical @param {string} sourceId
 */
export function customLocations(definition, canonical, sourceId) {
  /** @type {Record<string,Location>} */
  const locations = Object.create(null);
  /** @param {unknown} output @param {unknown} original @param {string} target @param {string} source @param {boolean} [derived] */
  function tree(output, original, target, source, derived = false) {
    locations[target] = { documentId: `source:${sourceId}`, pointer: source, ...(derived ? { derived: true } : {}) };
    if (Array.isArray(output))
      output.forEach((child, index) =>
        tree(
          child,
          Array.isArray(original) ? original[index] : undefined,
          `${target}/${index}`,
          Array.isArray(original) && index < original.length ? `${source}/${index}` : source,
          derived || !Array.isArray(original)
        )
      );
    else if (isRecord(output))
      for (const [key, child] of Object.entries(output)) {
        const exists = isRecord(original) && Object.hasOwn(original, key);
        tree(
          child,
          exists ? original[key] : undefined,
          `${target}/${escapePointer(key)}`,
          exists ? `${source}/${escapePointer(key)}` : source,
          derived || !exists
        );
      }
  }
  const components = /** @type {Record<string,unknown>} */ (canonical.components);
  tree(components.schemas, definition.schemas ?? {}, '/components/schemas', '/schemas');
  tree(components.securitySchemes, definition.securitySchemes ?? {}, '/components/securitySchemes', '/securitySchemes');
  const paths = /** @type {Record<string,Record<string,Record<string,unknown>>>} */ (canonical.paths);
  for (const [identity, operation] of Object.entries(definition.operations)) {
    const [method, route] = identity.split(' ');
    if (!method || !route) continue;
    const target = `/paths/${escapePointer(route)}/${method.toLowerCase()}`;
    const source = `/operations/${escapePointer(identity)}`;
    const output = paths[route]?.[method.toLowerCase()];
    if (!output) continue;
    tree(output, operation, target, source);
    const parameters = /** @type {Record<string,unknown>[]} */ (output.parameters ?? []);
    parameters.forEach((parameter, index) => {
      const key = parameter.in === 'path' ? 'pathParams' : parameter.in === 'header' ? 'headers' : 'query';
      const name = String(parameter.name);
      const original = operation[key]?.[name];
      const originalPointer = `${source}/${key}/${escapePointer(name)}`;
      const parameterPointer = `${target}/parameters/${index}`;
      tree(parameter, original, parameterPointer, originalPointer);
      if (key === 'pathParams') tree(parameter.schema, original, `${parameterPointer}/schema`, originalPointer);
    });
    const responses = /** @type {Record<string,Record<string,unknown>>} */ (output.responses);
    for (const [status, response] of Object.entries(responses)) {
      const original = operation.responses[status];
      const responsePointer = `${target}/responses/${status}`;
      const originalPointer = `${source}/responses/${status}`;
      if (isRecord(response.content))
        for (const [media, value] of Object.entries(response.content)) {
          const mediaPointer = `${responsePointer}/content/${escapePointer(media)}`;
          tree(value, original, mediaPointer, originalPointer, true);
          if (isRecord(value) && original?.schema)
            tree(value.schema, original.schema, `${mediaPointer}/schema`, `${originalPointer}/schema`);
        }
    }
    if (isRecord(output.requestBody) && isRecord(output.requestBody.content))
      for (const [media, value] of Object.entries(output.requestBody.content)) {
        const mediaPointer = `${target}/requestBody/content/${escapePointer(media)}`;
        tree(value, operation.body, mediaPointer, `${source}/body`, true);
        if (isRecord(value) && operation.body?.schema)
          tree(value.schema, operation.body.schema, `${mediaPointer}/schema`, `${source}/body/schema`);
      }
  }
  return locations;
}
