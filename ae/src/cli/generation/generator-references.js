import { createHash } from 'node:crypto';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { walkReferences, resolvePointer } from '../model/schema-walk.js';
import { prepareOrvalOperations } from './orval-operation-view.js';

/** Orval resolves recursive named component schemas. Hoist only schema targets in
 * its isolated view; preserve canonical resource content and all example values.
 * @param {Record<string,unknown>} view @param {string} sourceId
 */
export async function prepareOrvalReferences(view, sourceId) {
  prepareOrvalOperations(view, sourceId);
  const originalComponents = view.components;
  const components = isRecord(originalComponents) ? originalComponents : {};
  const originalSchemas = components.schemas;
  const schemas = isRecord(originalSchemas) ? originalSchemas : {};
  components.schemas = schemas;
  view.components = components;
  /** @type {Map<string,string>} */
  const names = new Map();
  const nonSchema = new Set();
  /** @type {{node:unknown,schema:boolean}[]} */
  const pending = [{ node: view, schema: false }];
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const frame = pending[cursor];
    if (!frame) continue;
    await walkReferences(
      frame.node,
      (node, _pointer, _base, _parent, schema) => {
        if (typeof node.$ref !== 'string' || !node.$ref.startsWith('#/x-nds-api-resources/')) return;
        const reference = node.$ref;
        if (!schema) {
          if (!nonSchema.has(reference)) {
            nonSchema.add(reference);
            pending.push({ node: resolvePointer(view, reference), schema: false });
          }
          return;
        }
        let name = names.get(reference);
        if (!name) {
          const target = resolvePointer(view, reference);
          if (target === undefined) fail('GENERATION_REFERENCE_INVALID', '冻结模型目标不存在。', { sourceId });
          name = 'NdsExternal' + createHash('sha256').update(reference).digest('hex').slice(0, 12);
          if (Object.hasOwn(schemas, name))
            fail('GENERATION_NAME_CONFLICT', '外部模型名字与原组件冲突。', { sourceId });
          names.set(reference, name);
          schemas[name] = structuredClone(target);
          pending.push({ node: schemas[name], schema: true });
        }
        node.$ref = `#/components/schemas/${name}`;
      },
      'https://nds-api.invalid/',
      { schema: frame.schema }
    );
  }
  const resources = view['x-nds-api-resources'];
  if (isRecord(resources))
    for (const reference of names.keys()) {
      const key = reference.slice('#/x-nds-api-resources/'.length);
      if (!key.includes('/') && !nonSchema.has(reference)) delete resources[key];
    }
}
