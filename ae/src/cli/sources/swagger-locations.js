import { isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
import { methods } from '../model/api-model.js';
/** Preserve recorded origins across known Swagger2 structural moves, without guessing scalar positions.
 * Unknown converter rewrites retain only their nearest recorded source ancestor.
 * @param {Record<string,unknown>} input @param {Record<string,unknown>} converted
 * @param {Record<string,import('../reports/report-types.js').Location>} original
 */
export function swaggerLocations(input, converted, original) {
  /** @type {Record<string,import('../reports/report-types.js').Location>} */
  const result = Object.create(null);
  /** @param {string} before @param {string} after */
  const move = (before, after) => {
    for (const [pointer, location] of Object.entries(original))
      if (pointer === before || pointer.startsWith(before + '/')) {
        const target = after + pointer.slice(before.length);
        if (resolvePointer(converted, '#' + target) !== undefined) result[target] = { ...location };
      }
  };
  move('', '');
  for (const [before, after] of /** @type {const} */ ([
    ['/definitions', '/components/schemas'],
    ['/securityDefinitions', '/components/securitySchemes'],
    ['/parameters', '/components/parameters'],
    ['/responses', '/components/responses']
  ]))
    move(before, after);
  const paths = isRecord(input.paths) ? input.paths : {};
  for (const [route, path] of Object.entries(paths)) {
    if (!isRecord(path)) continue;
    for (const method of methods) {
      const operation = path[method];
      if (!isRecord(operation)) continue;
      const pointer = '/paths/' + escapePointer(route) + '/' + method;
      const parameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      parameters.forEach((parameter, index) => {
        if (!isRecord(parameter) || parameter.in !== 'body') return;
        const before = pointer + '/parameters/' + index,
          after = pointer + '/requestBody';
        if (original[before]) result[after] = { ...original[before] };
        const content = resolvePointer(converted, '#' + after + '/content');
        if (isRecord(content))
          for (const media of Object.keys(content))
            move(before + '/schema', after + '/content/' + escapePointer(media) + '/schema');
      });
      const responses = isRecord(operation.responses) ? operation.responses : {};
      for (const status of Object.keys(responses)) {
        const at = pointer + '/responses/' + escapePointer(status);
        const content = resolvePointer(converted, '#' + at + '/content');
        if (isRecord(content))
          for (const media of Object.keys(content))
            move(at + '/schema', at + '/content/' + escapePointer(media) + '/schema');
      }
    }
  }
  return result;
}
