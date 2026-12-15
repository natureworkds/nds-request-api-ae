import path from 'node:path';
import { fail, keys, object, textValue } from '../foundation/diagnostics.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { validateResponseConfig } from './source-response-config.js';
import { isGeneratedIdentifier, namespace } from '../model/api-names.js';
import { manifestPath, sharedFileKinds } from '../model/generated-layout.js';
import { readDataFile, sha256 } from '../foundation/local-files.js';

/** @typedef {{ type: 'file'|'url', path?: string, url?: string, format: 'auto'|'openapi'|'nds-api', redirects: 'deny'|'same-origin', headersEnv: Record<string,string> }} SpecConfig */
/** @typedef {{ id: string, origin: string, output: string, spec: SpecConfig, grouping: { by: 'tag'|'path'|'single', aliases: Record<string,string> }, include?: { tags?: string[], operationIds?: string[] }, operationAliases: Record<string,string>, operationPolicy: Record<string, {auth?: 'none'|'inherit'|{provider:string}, responseType?: 'json'|'blob'|'void', reason?:string}>, response?: Record<string,unknown> }} SourceConfig */
const identifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/u;

/** @param {unknown} value @param {string} pointer */
export function validIdentifier(value, pointer) {
  const result = textValue(value, pointer);
  if (!isGeneratedIdentifier(result))
    fail('CONFIG_IDENTIFIER_INVALID', '必须使用非保留的单个 JavaScript 标识符。', { pointer });
  return result;
}

/** @param {unknown} value @param {string} pointer @param {boolean} [identifiers] */
function mapping(value, pointer, identifiers = false) {
  /** @type {Record<string,string>} */
  const result = Object.create(null);
  for (const [key, entry] of Object.entries(object(value ?? {}, pointer))) {
    textValue(key, pointer);
    result[key] = identifiers ? validIdentifier(entry, `${pointer}/${key}`) : textValue(entry, `${pointer}/${key}`);
  }
  return result;
}

/** @param {unknown} value @param {string} pointer @returns {SpecConfig} */
function specConfig(value, pointer) {
  const spec = object(value, pointer);
  keys(spec, ['type', 'url', 'path', 'format', 'redirects', 'headersEnv'], pointer);
  if (spec.type !== 'file' && spec.type !== 'url')
    fail('CONFIG_INVALID', 'spec.type 只接受 file 或 url。', { pointer });
  const format = spec.format ?? 'auto';
  const redirects = spec.redirects ?? 'deny';
  if (format !== 'auto' && format !== 'openapi' && format !== 'nds-api')
    fail('CONFIG_INVALID', '不支持的输入格式。', { pointer });
  if (redirects !== 'deny' && redirects !== 'same-origin')
    fail('CONFIG_INVALID', 'redirects 只接受 deny 或 same-origin。', { pointer });
  const headersEnv = mapping(spec.headersEnv, `${pointer}/headersEnv`);
  if (spec.type === 'file' && (spec.headersEnv !== undefined || spec.url !== undefined))
    fail('CONFIG_INVALID', 'file 来源不能声明 headersEnv 或 url。', { pointer });
  if (spec.type === 'url' && spec.path !== undefined) fail('CONFIG_INVALID', 'url 来源不能声明 path。', { pointer });
  const headerNames = new Set();
  for (const [header, envName] of Object.entries(headersEnv)) {
    if (headerNames.has(header.toLowerCase()))
      fail('CONFIG_HEADER_FORBIDDEN', '下载头名称存在大小写重复。', { pointer });
    headerNames.add(header.toLowerCase());
    if (
      !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u.test(header) ||
      /^(host|connection|content-length|transfer-encoding|upgrade|proxy-authorization)$/iu.test(header)
    )
      fail('CONFIG_HEADER_FORBIDDEN', '下载头名称无效或属于连接控制头。', { pointer });
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(envName))
      fail('CONFIG_INVALID', 'headersEnv 的值必须是环境变量名。', { pointer });
  }
  if (spec.type === 'file') {
    const file = textValue(spec.path, `${pointer}/path`);
    if (path.isAbsolute(file) || /^[A-Za-z]:/u.test(file))
      fail('CONFIG_INVALID', '本地规范 path 必须相对宿主根目录。', { pointer });
    return { type: 'file', path: file, format, redirects, headersEnv };
  }
  const url = textValue(spec.url, `${pointer}/url`);
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail('CONFIG_URL_INVALID', '文档 URL 无效。', { pointer });
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.hash)
    fail('CONFIG_URL_INVALID', '文档 URL 必须为无用户信息和 fragment 的 HTTP(S) 地址。', { pointer });
  return { type: 'url', url, format, redirects, headersEnv };
}

/** @param {unknown} value @param {string} pointer */
function stringList(value, pointer) {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some(entry => typeof entry !== 'string' || !entry.trim()) ||
    new Set(value).size !== value.length
  )
    fail('CONFIG_INVALID', '必须为非空、无重复的字符串数组。', { pointer });
  return /** @type {string[]} */ (value);
}

/** @param {unknown} value @param {number} index @param {string} root @returns {SourceConfig} */
function sourceConfig(value, index, root) {
  const pointer = `/sources/${index}`;
  const source = object(value, pointer);
  keys(
    source,
    ['id', 'spec', 'origin', 'output', 'grouping', 'include', 'operationAliases', 'operationPolicy', 'response'],
    pointer
  );
  const id = textValue(source.id, `${pointer}/id`);
  if (id === 'index' || id === 'mutator')
    fail('CONFIG_OUTPUT_CONFLICT', 'source id 会使原始 client 与固定入口/mutator 文件重名；请使用独立 ID。', {
      pointer: `${pointer}/id`
    });
  if (!/^[a-z][a-z0-9-]*$/u.test(id) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/iu.test(id))
    fail('CONFIG_SOURCE_ID_INVALID', 'source id 不是安全、唯一的目录标识。', { pointer });
  const origin = textValue(source.origin, `${pointer}/origin`);
  if (!identifier.test(origin))
    fail('CONFIG_IDENTIFIER_INVALID', 'origin 必须为逻辑标识符，不能是运行地址。', { pointer });
  const output = textValue(source.output, `${pointer}/output`).replaceAll('\\', '/');
  const absolute = path.resolve(root, output);
  if (
    path.isAbsolute(output) ||
    /^[A-Za-z]:/u.test(output) ||
    absolute === root ||
    !absolute.startsWith(root + path.sep) ||
    output.split('/').some(segment => ['..', '.', 'node_modules', '.nds-api', '.git'].includes(segment.toLowerCase()))
  )
    fail('CONFIG_OUTPUT_INVALID', 'output 必须是工程内独立的相对目录。', { pointer });
  const normalizedOutput = output.toLowerCase().replace(/\/$/u, '');
  const sharedFiles = [...Object.keys(sharedFileKinds), manifestPath];
  if (
    sharedFiles.some(
      file =>
        file === normalizedOutput || file.startsWith(normalizedOutput + '/') || normalizedOutput.startsWith(file + '/')
    )
  )
    fail('CONFIG_OUTPUT_CONFLICT', 'source 输出不能占用共用入口及其父目录。', { pointer });
  const grouping = object(source.grouping ?? {}, `${pointer}/grouping`);
  keys(grouping, ['by', 'aliases'], `${pointer}/grouping`);
  const by = grouping.by ?? 'tag';
  if (by !== 'tag' && by !== 'path' && by !== 'single') fail('CONFIG_INVALID', '不支持的分组规则。', { pointer });
  /** @type {SourceConfig} */
  const result = {
    id,
    origin,
    output,
    spec: specConfig(source.spec, `${pointer}/spec`),
    grouping: { by, aliases: mapping(grouping.aliases, `${pointer}/grouping/aliases`, true) },
    operationAliases: mapping(source.operationAliases, `${pointer}/operationAliases`, true),
    operationPolicy: Object.create(null)
  };
  if (source.include !== undefined) {
    const include = object(source.include, `${pointer}/include`);
    keys(include, ['tags', 'operationIds'], `${pointer}/include`);
    result.include = {};
    if (include.tags !== undefined) result.include.tags = stringList(include.tags, `${pointer}/include/tags`);
    if (include.operationIds !== undefined)
      result.include.operationIds = stringList(include.operationIds, `${pointer}/include/operationIds`);
  }
  for (const [identity, value] of Object.entries(object(source.operationPolicy ?? {}, `${pointer}/operationPolicy`))) {
    const policy = object(value, `${pointer}/operationPolicy/${identity}`);
    keys(policy, ['auth', 'responseType', 'reason'], pointer);
    if (policy.auth !== undefined && policy.auth !== 'none' && policy.auth !== 'inherit') {
      const auth = object(policy.auth, pointer);
      keys(auth, ['provider'], pointer);
      textValue(auth.provider, pointer);
    }
    if (
      policy.responseType !== undefined &&
      (typeof policy.responseType !== 'string' || !['json', 'blob', 'void'].includes(policy.responseType))
    )
      fail('CONFIG_INVALID', '不支持的 responseType。', { pointer });
    if (policy.reason !== undefined) textValue(policy.reason, pointer);
    result.operationPolicy[identity] = /** @type {SourceConfig['operationPolicy'][string]} */ (policy);
  }
  for (const identity of [...Object.keys(result.operationAliases), ...Object.keys(result.operationPolicy)]) {
    if (!/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS|TRACE) \/[^\s?#]*$/u.test(identity))
      fail('CONFIG_OPERATION_INVALID', 'operation 键必须为大写 METHOD 和模板路径。', { pointer });
  }
  if (source.response !== undefined) result.response = validateResponseConfig(source.response, `${pointer}/response`);
  return result;
}

/** @param {unknown} value @param {string} root */
export function validateRootConfig(value, root) {
  const config = object(value, '');
  keys(config, ['version', 'sources', 'formatting'], '');
  if (config.version !== 1 || !Array.isArray(config.sources) || !config.sources.length)
    fail('CONFIG_INVALID', '需要 version:1 和至少一个 source。');
  const sources = config.sources.map((entry, index) => sourceConfig(entry, index, path.resolve(root)));
  if (new Set(sources.map(source => source.id)).size !== sources.length)
    fail('CONFIG_SOURCE_DUPLICATE', 'source id 不得重复。');
  if (
    sources.some(source => !isGeneratedIdentifier(namespace(source.id))) ||
    new Set(sources.map(source => namespace(source.id))).size !== sources.length
  )
    fail('CONFIG_SOURCE_NAME_CONFLICT', 'source id 形成了禁用或重复的导出键。');
  for (const a of sources)
    for (const b of sources) {
      if (a === b) continue;
      const left = a.output.toLowerCase().replace(/\/$/u, '');
      const right = b.output.toLowerCase().replace(/\/$/u, '');
      if (left === right || left.startsWith(right + '/')) fail('CONFIG_OUTPUT_CONFLICT', 'source 输出目录重叠。');
    }
  const formatting = object(config.formatting ?? {}, '/formatting');
  keys(formatting, ['engine'], '/formatting');
  const engine = formatting.engine ?? 'auto';
  if (typeof engine !== 'string' || !['auto', 'oxfmt', 'prettier', 'ae-default'].includes(engine))
    fail('CONFIG_INVALID', '不支持的格式化引擎。');
  return { version: 1, sources, formatting: { engine } };
}

/** @param {string} root */
export async function readRootConfig(root) {
  return (await readRootConfigSnapshot(root)).config;
}

/** Read one bounded, non-symlink root JSON and retain its exact bytes as an input fence.
 * @param {string} root
 */
export async function readRootConfigSnapshot(root) {
  let content;
  try {
    content = await readDataFile(root, 'nds-api.config.json', 2 * 1024 * 1024);
  } catch {
    fail('CONFIG_READ_FAILED', '无法读取宿主根目录的 nds-api.config.json。');
  }
  if (!content) fail('CONFIG_READ_FAILED', '宿主根目录缺少 nds-api.config.json。');
  return {
    config: validateRootConfig(parseDocumentBytes(content, { sourceId: 'config', jsonOnly: true }), root),
    readOnly: { 'nds-api.config.json': sha256(content) }
  };
}
