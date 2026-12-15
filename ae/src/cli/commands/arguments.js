import { fail } from '../foundation/diagnostics.js';
const commands = ['init', 'check', 'pull', 'diff', 'apply', 'discard', 'generate'];
/** @typedef {'init'|'check'|'pull'|'diff'|'apply'|'discard'|'generate'} Command */
/** @typedef {{ command:Command,help:boolean,explicitSelection:boolean,requestedSourceIds:string[],code:boolean,withDocs:boolean,preview:boolean,acceptRenames:boolean,acceptMoves:boolean,format:'text'|'json'|'markdown',out?:string }} Arguments */

/** @param {string} message @returns {never} */
function usage(message) {
  fail('CLI_ARGUMENT_INVALID', message, {
    stage: 'arguments',
    documentId: 'cli',
    exitCode: 2,
    suggestion: '执行 nds-api --help 查看七个命令和已支持参数。'
  });
}
/** Parse only; importing this module cannot access config, credentials or sources.
 * @param {readonly string[]} argv @returns {Arguments}
 */
export function parseArguments(argv) {
  const [first, ...rest] = argv;
  const help =
    argv.length === 0 ||
    (argv.length === 1 && (first === '--help' || first === '-h')) ||
    (argv.length === 2 && commands.includes(first ?? '') && (rest[0] === '--help' || rest[0] === '-h'));
  if (!help && !commands.includes(first ?? '')) usage('需要一个已登记的命令。');
  const command = /** @type {Command} */ (commands.includes(first ?? '') ? first : 'init');
  /** @type {Arguments} */
  const result = {
    command,
    help,
    explicitSelection: false,
    requestedSourceIds: [],
    code: false,
    withDocs: false,
    preview: false,
    acceptRenames: false,
    acceptMoves: false,
    format: 'text'
  };
  if (help) return result;
  const booleanFlags = {
    '--code': ['diff', 'code'],
    '--with-docs': ['diff', 'withDocs'],
    '--preview': ['generate', 'preview'],
    '--accept-renames': ['apply', 'acceptRenames'],
    '--accept-moves': ['apply', 'acceptMoves']
  };
  const seen = new Set();
  for (let index = 0; index < rest.length; index++) {
    const token = rest[index];
    if (!token) usage('参数不能为空。');
    const equal = token.indexOf('=');
    const flag = equal < 0 ? token : token.slice(0, equal);
    if (Object.hasOwn(booleanFlags, flag)) {
      const declaration = booleanFlags[/** @type {keyof typeof booleanFlags} */ (flag)];
      if (equal >= 0 || seen.has(flag) || declaration[0] !== command) usage('此布尔参数不适用于当前命令或被重复设置。');
      seen.add(flag);
      const property = /** @type {'code'|'withDocs'|'preview'|'acceptRenames'|'acceptMoves'} */ (declaration[1]);
      result[property] = true;
      continue;
    }
    if (!['--source', '--format', '--out'].includes(flag)) usage('遇到未登记的参数或位置参数。');
    if (flag === '--source' && command === 'init') usage('init 不接受 source 选择。');
    if (flag !== '--source' && command !== 'diff') usage('format/out 仅适用于 diff。');
    if (flag !== '--source' && seen.has(flag)) usage('单值参数不能重复设置。');
    seen.add(flag);
    const value = equal < 0 ? rest[++index] : token.slice(equal + 1);
    if (value === undefined || !value.trim() || value.startsWith('--') || /[\x00-\x1f\x7f]/u.test(value))
      usage('参数缺少非空值。');
    if (flag === '--source') {
      if (!/^[a-z][a-z0-9-]*$/u.test(value)) usage('source 只接受单个精确 ID；多选请重复 --source。');
      result.explicitSelection = true;
      result.requestedSourceIds.push(value);
    } else if (flag === '--format') {
      if (value !== 'text' && value !== 'json' && value !== 'markdown') usage('format 只接受 text/json/markdown。');
      result.format = value;
    } else result.out = value;
  }
  result.requestedSourceIds = [...new Set(result.requestedSourceIds)].sort();
  return result;
}

export const helpText = `nds-api: 本地接口规范管理与 API 生成
  init                         仅创建缺失的根配置模板
  check [--source id]           读取当前来源，检查变化，不采用
  pull [--source id]            拉取候选、报告和建议
  diff [--source id]            查看候选变化
       [--code] [--with-docs] [--format text|json|markdown] [--out path]
  apply [--source id]           显式采用候选并生成 API
        [--accept-renames] [--accept-moves]
  discard [--source id]         丢弃候选
  generate [--source id] [--preview]  只从已采用基线生成
重复 --source 可多选；不提供 watch、CI、自动采用或 --force。
`;
