import { fail } from '../foundation/diagnostics.js';
/** @typedef {'empty'|'synced'|'reviewing'} SourceState */
/** @param {import('./arguments.js').Arguments} args @param {ReturnType<import('../sources/source-config.js').validateRootConfig>} config */
export function selectSources(args, config) {
  const ids = config.sources.map(source => source.id).sort();
  if (args.explicitSelection)
    for (const id of args.requestedSourceIds) {
      if (!ids.includes(id))
        fail('CLI_SOURCE_UNKNOWN', `未配置 source ${id}。`, {
          stage: 'arguments',
          documentId: 'cli',
          sourceId: id,
          exitCode: 2,
          suggestion: '按 nds-api.config.json 中的 source id 选择，不使用 origin/tag。'
        });
    }
  return args.explicitSelection ? args.requestedSourceIds : ids;
}

/** Plan from the post-recovery snapshot. No current documents, env values or runtime modules.
 * @param {import('./arguments.js').Arguments} args
 * @param {ReturnType<import('../sources/source-config.js').validateRootConfig>} config
 * @param {Readonly<Record<string,SourceState>>} states
 */
export function planSources(args, config, states) {
  const requestedSourceIds = selectSources(args, config);
  const candidateCommand = ['diff', 'apply', 'discard'].includes(args.command);
  const actionableSourceIds = [];
  /** @type {{sourceId:string,state:SourceState,reason:string}[]} */
  const skipped = [];
  for (const id of requestedSourceIds) {
    const state = states[id];
    if (!state) fail('CLI_SOURCE_STATE_INVALID', '无法确定 source 状态。', { sourceId: id, stage: 'planning' });
    const allowed = candidateCommand ? state === 'reviewing' : args.command === 'generate' ? state === 'synced' : true;
    if (!allowed && (args.explicitSelection || args.command === 'generate'))
      fail('CLI_SOURCE_STATE_INVALID', `${args.command} 不适用于 ${id} 的 ${state} 状态。`, {
        sourceId: id,
        stage: 'planning',
        suggestion: candidateCommand
          ? '先 pull 建立候选，或选择确有待审候选的 source。'
          : '先采用/丢弃现有候选；generate 只读取已采用基线。'
      });
    if (allowed) actionableSourceIds.push(id);
    else skipped.push({ sourceId: id, state, reason: '没有待处理候选' });
  }
  if (args.command === 'diff' && args.format === 'json' && actionableSourceIds.length !== 1)
    fail('CLI_REPORT_SCOPE_INVALID', 'JSON 报告必须恰好对应一个待审 source。', {
      stage: 'planning',
      documentId: 'cli',
      exitCode: 2,
      suggestion: '用 --source 选择一个 reviewing source，或改用 text/markdown 汇总。'
    });
  return Object.freeze({
    requestedSourceIds: Object.freeze(requestedSourceIds),
    actionableSourceIds: Object.freeze(actionableSourceIds),
    skipped: Object.freeze(skipped),
    readsCurrentSource: args.command === 'check' || args.command === 'pull'
  });
}
