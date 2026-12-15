import { operations } from '../model/api-model.js';
import { escapePointer, isRecord } from '../foundation/diagnostics.js';
import { originalLocation } from './report-locations.js';
/** @typedef {import('./report-types.js').ServerDiagnostic} Diagnostic */

/** No requests, credentials, routing or baseURL changes. Absolute and relative declarations are metadata only.
 * @param {import('./report-types.js').Snapshot} snapshot @param {{id:string,origin:string}} source
 */
export function analyzeServers(snapshot, source) {
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  const targets = new Map();
  const mounts = new Map();
  /** @type {Set<string>} */
  const seen = new Set();
  /** @param {Diagnostic['code']} code @param {string} pointer @param {string[]} keys @param {string} message @param {Diagnostic['analysis']} [analysis] @param {Diagnostic['evidence']} [evidence] */
  const add = (code, pointer, keys, message, analysis = 'complete', evidence = []) => {
    const identity = `${code}:${pointer}:${keys.join('|')}`;
    if (seen.has(identity)) return;
    seen.add(identity);
    diagnostics.push({
      code,
      level: code === 'SERVER_DECLARATION_INVALID' ? 'error' : code === 'SERVER_OVERRIDE' ? 'info' : 'warning',
      sourceId: source.id,
      originTag: source.origin,
      operationKeys: [...keys].sort(),
      evidence,
      analysis,
      message,
      suggestedActions: ['核对宿主 origin 对应的 baseURL/代理挂载；规范 servers 不会改变实际请求地址。']
    });
  };
  for (const item of operations(snapshot.canonical, source.id)) {
    const operationPointer = `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`;
    const scope = Object.hasOwn(item.operation, 'servers')
      ? 'operation'
      : Object.hasOwn(item.pathItem, 'servers')
        ? 'path'
        : 'document';
    const owner = scope === 'operation' ? item.operation : scope === 'path' ? item.pathItem : snapshot.canonical;
    const pointer =
      (scope === 'operation' ? operationPointer : scope === 'path' ? `/paths/${escapePointer(item.route)}` : '') +
      '/servers';
    const servers = owner.servers;
    if (servers === undefined) continue;
    if (!Array.isArray(servers)) {
      add('SERVER_DECLARATION_INVALID', pointer, [item.identity], 'servers 不是数组。', 'partial');
      continue;
    }
    /** @type {Diagnostic['evidence']} */
    const evidence = [];
    let partial = false;
    for (let index = 0; index < servers.length; index++) {
      const server = servers[index];
      if (!isRecord(server) || typeof server.url !== 'string') {
        add('SERVER_DECLARATION_INVALID', pointer, [item.identity], 'server 缺少有效 URL。', 'partial');
        partial = true;
        continue;
      }
      if (/\{[^}]+\}/u.test(server.url)) {
        partial = true;
        add(
          'SERVER_ANALYSIS_PARTIAL',
          pointer,
          [item.identity],
          'server 含变量；未枚举变量组合，无法证明目标和挂载唯一。',
          'partial'
        );
        continue;
      }
      let parsed;
      try {
        parsed = new URL(server.url, 'https://nds-relative.invalid/');
      } catch {
        partial = true;
        add('SERVER_DECLARATION_INVALID', pointer, [item.identity], 'server URL 无法解析。', 'partial');
        continue;
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        partial = true;
        add('SERVER_DECLARATION_INVALID', pointer, [item.identity], 'server 不是 HTTP(S) 声明。', 'partial');
        continue;
      }
      const relative = parsed.origin === 'https://nds-relative.invalid';
      const target = relative ? '<relative>' : parsed.origin;
      const mount = parsed.pathname.replace(/\/$/u, '') || '/';
      const location = originalLocation(snapshot, `${pointer}/${index}`);
      if (location)
        evidence.push({
          ...location,
          scope,
          serverDisplay: `${relative ? '' : parsed.origin}${parsed.pathname}${parsed.search ? '?<redacted>' : ''}`
        });
      else partial = true;
      const key = `${scope}:${pointer}:${index}`;
      targets.set(key, target);
      mounts.set(key, mount);
      if (mount !== '/' && (item.route === mount || item.route.startsWith(mount + '/')))
        add(
          'SERVER_PREFIX_REVIEW',
          pointer,
          [item.identity],
          'operation 路径可能已包含声明的挂载前缀；请复核代理是否再次拼接。',
          partial ? 'partial' : 'complete',
          evidence
        );
    }
    if (servers.length > 1)
      add(
        'SERVER_ALTERNATIVES',
        pointer,
        [item.identity],
        '有效 servers 声明含多个候选；生成仍只绑定配置的单个 origin。',
        partial ? 'partial' : 'complete',
        evidence
      );
    if (scope !== 'document')
      add(
        'SERVER_OVERRIDE',
        pointer,
        [item.identity],
        'path/operation 层声明覆盖了上层 server 元数据。',
        partial ? 'partial' : 'complete',
        evidence
      );
    if (partial)
      add(
        'SERVER_ANALYSIS_PARTIAL',
        pointer,
        [item.identity],
        '部分 server 证据或目标尚不能完整确认。',
        'partial',
        evidence
      );
  }
  const keys = operations(snapshot.canonical, source.id).map(item => item.identity);
  if (new Set(targets.values()).size > 1)
    add('SERVER_TARGET_VARIATION', '', keys, '同一 source 的有效声明涉及不同目标；不会自动拆 source 或探测服务。');
  if (new Set(mounts.values()).size > 1)
    add('SERVER_MOUNT_VARIATION', '', keys, '同一 source 的有效声明涉及不同挂载路径；请核对统一代理是否满足这些路径。');
  return diagnostics.sort((a, b) => `${a.code}:${a.operationKeys}`.localeCompare(`${b.code}:${b.operationKeys}`, 'en'));
}
