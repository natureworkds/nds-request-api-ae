import { operations } from '../model/api-model.js';
import { operationFields } from '../model/operation-context.js';
import { escapePointer, isRecord } from '../foundation/diagnostics.js';
/** @typedef {import('./schema-domain.js').Frame} Frame */
/** Resolve protocol Reference Objects with physical provenance, never Schema Objects.
 * @param {Frame} frame
 */
export function fields(frame) {
  return operationFields(frame.doc, frame.value, frame.pointer, frame.sourceId);
}
/** @param {Frame} frame @param {string} name @returns {Frame|undefined} */
export function field(frame, name) {
  const value = fields(frame).get(name);
  return value ? { ...frame, ...value } : undefined;
}
/** @param {Record<string,unknown>} doc @param {string} sourceId */
export function contexts(doc, sourceId) {
  return new Map(
    operations(doc, sourceId).map(item => {
      const path = {
        doc,
        sourceId,
        value: isRecord(doc.paths) ? doc.paths[item.route] : undefined,
        pointer: '/paths/' + escapePointer(item.route)
      };
      const operation = field(path, item.method.toLowerCase());
      if (!operation) throw new Error('Missing normalized operation context');
      /** @type {Map<string,Frame>} */
      const parameters = new Map();
      for (const parent of [path, operation]) {
        const list = field(parent, 'parameters');
        if (list && Array.isArray(list.value))
          list.value.forEach((value, index) => {
            const parameter = { ...list, value, pointer: list.pointer + '/' + index };
            const name = field(parameter, 'name')?.value,
              location = field(parameter, 'in')?.value;
            parameters.set(`${location}:${location === 'header' ? String(name).toLowerCase() : name}`, parameter);
          });
      }
      return [
        item.identity,
        { operation, parameters, body: field(operation, 'requestBody'), responses: field(operation, 'responses') }
      ];
    })
  );
}
/** @param {Frame|undefined} frame @returns {Map<string,Frame>} */
export function entries(frame) {
  return new Map(
    frame
      ? [...fields(frame)].filter(([key]) => !key.startsWith('x-')).map(([key, value]) => [key, { ...frame, ...value }])
      : []
  );
}
/** @param {Map<string,Frame>} map @param {string} status */
export const responseFor = (map, status) => map.get(status) ?? map.get(status[0] + 'XX') ?? map.get('default');
/** @param {Map<string,Frame>} map @param {string} media */
export const mediaFor = (map, media) => map.get(media) ?? map.get(media.split('/')[0] + '/*') ?? map.get('*/*');
