import { escapePointer, isRecord, fail } from '../foundation/diagnostics.js';

const opaque = new Set(['example', 'default', 'enum', 'const', 'value']);
const maps = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'schemas', 'dependentSchemas']);
/** Walk semantic reference positions, leaving example/default/extension data opaque.
 * @param {unknown} document
 * @param {(node:Record<string,unknown>, pointer:string, base:string, parentBase:string,schema:boolean)=>void|Promise<void>} visit
 * @param {string} base
 * @param {{schema?:boolean}} [options]
 */
export async function walkReferences(document, visit, base, options = {}) {
  /** @param {unknown} value @param {string} pointer @param {string} currentBase @param {boolean} [map] */
  async function walk(value, pointer, currentBase, map = false, schema = false) {
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) await walk(value[i], `${pointer}/${i}`, currentBase, false, schema);
      return;
    }
    if (!isRecord(value)) return;
    if (!map) {
      const parentBase = currentBase;
      if (typeof value.$id === 'string') {
        try {
          currentBase = new URL(value.$id, currentBase).href;
        } catch {
          fail('SOURCE_REF_UNSUPPORTED', '$id 无法按所属资源的基址解析。', { pointer });
        }
      }
      await visit(value, pointer, currentBase, parentBase, schema);
    }
    for (const [key, child] of Object.entries(value)) {
      if (!map && (opaque.has(key) || key.startsWith('x-') || (schema && key === 'examples'))) continue;
      const childMap = !map && (maps.has(key) || key === 'examples');
      const childSchema =
        schema ||
        ['schema', 'schemas', 'definitions', '$defs', 'properties', 'patternProperties', 'dependentSchemas'].includes(
          key
        );
      await walk(child, `${pointer}/${escapePointer(key)}`, currentBase, childMap, childSchema);
    }
  }
  await walk(document, '', base, false, options.schema ?? false);
}

/** @param {Record<string,unknown>} document @param {string} fragment */
export function resolvePointer(document, fragment) {
  if (fragment === '' || fragment === '#') return document;
  let pointer;
  try {
    pointer = decodeURIComponent(fragment.replace(/^#/u, ''));
  } catch {
    return undefined;
  }
  if (!pointer.startsWith('/') || /~(?![01])/u.test(pointer)) return undefined;
  /** @type {unknown} */
  let value = document;
  for (const raw of pointer.slice(1).split('/')) {
    const token = raw.replaceAll('~1', '/').replaceAll('~0', '~');
    if ((!isRecord(value) && !Array.isArray(value)) || !Object.hasOwn(value, token)) return undefined;
    value = /** @type {Record<string,unknown>} */ (value)[token];
  }
  return value;
}
