import { operations, resolvedObject } from '../model/api-model.js';
import { isRecord } from '../foundation/diagnostics.js';

/** Orval's inline Response Object refs can name a type after a numeric Pointer
 * token without emitting that declaration. Materialize non-schema request/response
 * objects in this isolated view; preserve schema refs for real model generation.
 * Canonical refs and provenance are never changed here.
 * @param {Record<string,unknown>} view @param {string} sourceId
 */
export function prepareOrvalOperations(view, sourceId) {
  const items = operations(view, sourceId);
  /** @param {unknown} value */
  const object = value => structuredClone(resolvedObject(view, value, sourceId));
  /** @param {unknown} value */
  const parameters = value => (Array.isArray(value) ? value.map(object) : value);
  /** @type {Record<string,Record<string,unknown>>} */
  const paths = Object.create(null);
  for (const item of items) {
    const pathItem = paths[item.route] ?? structuredClone(item.pathItem);
    pathItem.parameters = parameters(item.pathItem.parameters);
    paths[item.route] = pathItem;
    const operation = structuredClone(item.operation);
    operation.parameters = parameters(operation.parameters);
    if (operation.requestBody !== undefined) operation.requestBody = object(operation.requestBody);
    const responses = object(operation.responses);
    for (const [status, raw] of Object.entries(responses)) {
      if (status.startsWith('x-')) continue;
      const response = object(raw);
      if (isRecord(response.headers))
        for (const [name, header] of Object.entries(response.headers)) response.headers[name] = object(header);
      responses[status] = response;
    }
    operation.responses = responses;
    pathItem[item.method.toLowerCase()] = operation;
  }
  // Keep path-map extensions and paths without operations intact as metadata.
  if (isRecord(view.paths)) view.paths = { ...view.paths, ...paths };
}
