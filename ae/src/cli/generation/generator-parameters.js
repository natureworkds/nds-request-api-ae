import { fail, isRecord } from '../foundation/diagnostics.js';
import { inputSchema, inputType, collectionShape, inputPointer } from './generator-input-schema.js';
const ignoredHeader = /^(?:accept|content-type|authorization)$/iu;
/** @param {Record<string,unknown>} parameter */
export const isIgnoredHeader = parameter => parameter.in === 'header' && ignoredHeader.test(String(parameter.name));

/** @param {Record<string,unknown>} spec @param {ReturnType<import('../model/api-model.js').operations>[number]} item @param {import('@orval/core').GeneratorVerbOptions} verb @param {string} sourceId */
export function parameterExpression(spec, item, verb, sourceId) {
  const variables = [...verb.route.matchAll(/\$\{([^}]+)\}/gu)].map(match => match[1]);
  const pathNames = [...item.route.matchAll(/\{([^}]+)\}/gu)].map(match => match[1]);
  return (
    '[' +
    item.parameters
      .filter(parameter => !isIgnoredHeader(parameter))
      .map(parameter => {
        const key = `${parameter.in}:${parameter.in === 'header' ? String(parameter.name).toLowerCase() : parameter.name}`;
        const pointer = item.parameterPointers[key] ?? inputPointer(item) + '/parameters';
        const bad = (/** @type {string} */ message) =>
          fail('GENERATION_PARAMETER_UNSUPPORTED', message, { sourceId, pointer, stage: 'generation' });
        if (!['path', 'query', 'header'].includes(String(parameter.in)))
          bad('浏览器不支持直接设置Cookie参数或此参数位置。');
        const content = isRecord(parameter.content) ? parameter.content : undefined;
        const media = content ? Object.keys(content) : [];
        if (
          content &&
          (media.length !== 1 || !/^(?:application\/(?:[\w.+-]+\+)?json|text\/plain)$/iu.test(media[0] ?? ''))
        )
          bad('参数content首期只支持单一JSON或text/plain媒体。');
        const mediaObject = content && isRecord(content[media[0] ?? '']) ? content[media[0] ?? ''] : {};
        const schema = inputSchema(
          spec,
          content && isRecord(mediaObject) ? mediaObject.schema : parameter.schema,
          sourceId
        );
        const style = parameter.style ?? (parameter.in === 'query' ? 'form' : 'simple');
        const explode = parameter.explode ?? style === 'form';
        if (!content) {
          const allowed =
            parameter.in === 'query'
              ? ['form', 'spaceDelimited', 'pipeDelimited', 'deepObject']
              : parameter.in === 'path'
                ? ['simple', 'label', 'matrix']
                : ['simple'];
          if (!allowed.includes(String(style))) bad('参数style与位置不匹配。');
          if (style === 'deepObject' && (inputType(schema) !== 'object' || explode !== true))
            bad('deepObject必须明确explode=true且为平面对象。');
          if (
            ['spaceDelimited', 'pipeDelimited'].includes(String(style)) &&
            (!['array', 'object'].includes(inputType(schema) ?? '') || explode !== false)
          )
            bad('分隔参数必须是数组/对象且explode=false。');
        }
        const pathVariable = variables[pathNames.indexOf(String(parameter.name))];
        const index =
          parameter.in === 'path'
            ? verb.props.findIndex(prop => prop.name === pathVariable)
            : verb.props.findIndex(prop => prop.type === (parameter.in === 'query' ? 'queryParam' : 'header'));
        if (index < 0) bad('Orval参数与原声明无法对应。');
        const value =
          parameter.in === 'path' ? `args[${index}]` : `args[${index}]?.[${JSON.stringify(parameter.name)}]`;
        const descriptor = {
          name: parameter.name,
          in: parameter.in,
          required: parameter.required === true,
          ...collectionShape(spec, schema, sourceId),
          style,
          explode,
          allowReserved: parameter.in === 'query' && parameter.allowReserved === true,
          ...(content ? { contentKind: (media[0] ?? '').toLowerCase() === 'text/plain' ? 'text' : 'json' } : {}),
          pointer
        };
        return `{...${JSON.stringify(descriptor)},value:${value}}`;
      })
      .join(',') +
    ']'
  );
}
