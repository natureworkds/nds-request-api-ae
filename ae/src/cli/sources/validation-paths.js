import { isRecord, escapePointer } from '../foundation/diagnostics.js';
import { operationFields } from '../model/operation-context.js';

/** Scalar treats a Path Item containing $ref as a closed Reference Object.
 * Check its own fields as a Path Item before I/O; after freezing, validate the
 * complete effective object and reject undefined overlapping fields. This only
 * changes a validation view, never the retained canonical document.
 * @param {Record<string,unknown>} input @param {string} sourceId @param {boolean} frozen
 */
export function pathItemValidationView(input, sourceId, frozen) {
  const view = structuredClone(input);
  /** @param {unknown} source @param {unknown} target @param {string} pointer @param {boolean} [paths] */
  const map = (source, target, pointer, paths = false) => {
    if (!isRecord(source) || !isRecord(target)) return;
    for (const [name, node] of Object.entries(source)) {
      if ((paths ? !name.startsWith('/') : name.startsWith('x-')) || !isRecord(node) || typeof node.$ref !== 'string')
        continue;
      if (frozen)
        target[name] = Object.fromEntries(
          [...operationFields(input, node, pointer + '/' + escapePointer(name), sourceId, true)].map(([key, field]) => [
            key,
            structuredClone(field.value)
          ])
        );
      else if (Object.keys(node).some(key => key !== '$ref' && !key.startsWith('x-'))) {
        const copy = { ...node };
        delete copy.$ref;
        target[name] = copy;
      }
    }
  };
  map(input.paths, view.paths, '/paths', true);
  map(input.webhooks, view.webhooks, '/webhooks');
  if (isRecord(input.components) && isRecord(view.components))
    map(input.components.pathItems, view.components.pathItems, '/components/pathItems');
  return view;
}
