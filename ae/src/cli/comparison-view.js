import { localReferenceView } from './source-references.js';
import { operations } from './api-model.js';
import { walkReferences } from './schema-walk.js';
import { isRecord } from './diagnostics.js';

/** Separate compatibility input from retained canonical input. Never strip DTO fields by name.
 * @param {Record<string,unknown>} canonical @param {string} sourceId
 */
export async function comparisonView(canonical, sourceId) {
  const view = await localReferenceView(canonical, sourceId);
  delete view.servers;
  for (const item of operations(view, sourceId)) {
    delete item.pathItem.servers;
    delete item.operation.servers;
    delete item.operation.description;
    // AE determines authentication compatibility separately; missing declaration is not anonymity.
    delete item.operation.security;
  }
  delete view.security;
  if (isRecord(view.components)) delete view.components.securitySchemes;
  await walkReferences(
    view,
    node => {
      delete node.example;
      delete node.examples;
      for (const key of Object.keys(node))
        if (key.startsWith('x-') && !['x-nds-api-resources', 'x-nds-api-derived-operation-id'].includes(key))
          delete node[key];
    },
    'urn:nds-api:comparison'
  );
  return view;
}
