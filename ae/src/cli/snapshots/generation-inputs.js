import { stableJSON } from '../sources/source-normalize.js';
import { sha256 } from '../foundation/local-files.js';
import { validateRootConfig } from '../sources/source-config.js';
import { fail, isRecord } from '../foundation/diagnostics.js';
/** @param {import('../sources/source-config.js').SourceConfig} source @param {{engine:string}} formatting */
export function generationInputs(source, formatting) {
  return {
    sourceId: source.id,
    originTag: source.origin,
    output: source.output,
    include: source.include ?? null,
    grouping: source.grouping,
    operationAliases: source.operationAliases,
    operationPolicy: source.operationPolicy,
    response: source.response ?? null,
    formatting
  };
}
/** @param {unknown} input @param {string} sourceId */
export function validateGenerationInputs(input, sourceId) {
  const keys = [
    'sourceId',
    'originTag',
    'output',
    'include',
    'grouping',
    'operationAliases',
    'operationPolicy',
    'response',
    'formatting'
  ];
  if (
    !isRecord(input) ||
    Object.keys(input).length !== keys.length ||
    keys.some(key => !Object.hasOwn(input, key)) ||
    input.sourceId !== sourceId
  )
    fail('SNAPSHOT_INPUT_INVALID', '快照缺少完整且已识别的非敏感生成输入。', { sourceId, stage: 'snapshot' });
  const config = validateRootConfig(
    {
      version: 1,
      formatting: input.formatting,
      sources: [
        {
          id: sourceId,
          origin: input.originTag,
          output: input.output,
          spec: { type: 'file', path: 'frozen.json' },
          grouping: input.grouping,
          operationAliases: input.operationAliases,
          operationPolicy: input.operationPolicy,
          ...(input.include === null ? {} : { include: input.include }),
          ...(input.response === null ? {} : { response: input.response })
        }
      ]
    },
    '/project'
  );
  const source = config.sources[0];
  if (!source) fail('SNAPSHOT_INPUT_INVALID', '快照缺少 source。', { sourceId, stage: 'snapshot' });
  const result = generationInputs(source, config.formatting);
  if (stableJSON(result) !== stableJSON(input))
    fail('SNAPSHOT_INPUT_INVALID', '快照生成输入不是已解析的完整配置。', { sourceId, stage: 'snapshot' });
  return result;
}
/** @param {ReturnType<typeof generationInputs>} inputs */
export const generationInputsHash = inputs => sha256(stableJSON(inputs));
