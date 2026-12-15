import { operations, resolvedObject } from '../model/api-model.js';
import { resolveNames } from '../model/api-names.js';
import { CliError, isRecord } from '../foundation/diagnostics.js';
import { readDataFile, sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { normalizerVersion } from '../profiles/generation-profile.js';
/** @param {ReturnType<import('../snapshots/source-snapshot.js').prepareSnapshot>} subject @param {import('../sources/source-config.js').SourceConfig} source @param {Record<string,import('../model/api-names.js').OperationName>} [adopted] */
export function sourceSuggestions(subject, source, adopted) {
  const items = operations(subject.canonical, source.id);
  /** @type {{level:'BLOCKER'|'REQUIRED'|'INFO',code:string,operationKeys:string[],message:string}[]} */
  const issues = [];
  /** @type {Record<string,unknown>} */
  const operationPolicy = Object.create(null);
  const authReview = [];
  let envelopes = 0,
    successSchemas = 0;
  const hasSecurity = items.some(item => (item.operation.security ?? subject.canonical.security) !== undefined);
  for (const item of items) {
    if (item.operation['x-nds-api-derived-operation-id'] === true)
      issues.push({
        level: 'INFO',
        code: 'OPERATION_ID_DERIVED',
        operationKeys: [item.identity],
        message:
          '上游未声明 operationId，AE按完整路径补内部ID；公开API仍按分组派生并沿用alias/命名锁，可选补充可读别名。'
      });
    const security = item.operation.security ?? subject.canonical.security;
    if (security === undefined && /(login|signin|register|captcha|code|callback|oauth)/iu.test(item.route)) {
      issues.push({
        level: 'BLOCKER',
        code: 'AUTH_REQUIREMENT_UNKNOWN',
        operationKeys: [item.identity],
        message: '路径只是人工核对线索；确认真实服务允许匿名后才选择 auth:none，不按路径自动关闭认证。'
      });
      authReview.push({ operationKey: item.identity, candidate: { auth: 'none' }, requiresManualConfirmation: true });
    }
    const responses = resolvedObject(subject.canonical, item.operation.responses, source.id);
    if (security === undefined && Object.hasOwn(responses, '401') && !hasSecurity)
      issues.push({
        level: 'BLOCKER',
        code: 'SECURITY_METADATA_MISSING',
        operationKeys: [item.identity],
        message: '全库缺少 security，且接口声明 401；请补认证要求，不推断匿名或自动刷新。'
      });
    for (const [status, value] of Object.entries(responses)) {
      if (!/^2(?:\d\d|XX)$/iu.test(status)) continue;
      const response = resolvedObject(subject.canonical, value, source.id);
      if (!isRecord(response.content)) {
        if (
          status !== '204' &&
          item.method !== 'HEAD' &&
          /(export|download|template|excel|file|zip)/iu.test(item.route)
        ) {
          issues.push({
            level: 'REQUIRED',
            code: 'DOWNLOAD_MEDIA_UNKNOWN',
            operationKeys: [item.identity],
            message: '成功响应缺少媒体声明，当前按 void 生成；确认文件协议后可复制 responseType:blob 候选。'
          });
          operationPolicy[item.identity] = { responseType: 'blob' };
        }
        continue;
      }
      if (Object.hasOwn(response.content, 'text/event-stream'))
        issues.push({
          level: 'INFO',
          code: 'SSE_DECLARED',
          operationKeys: [item.identity],
          message: '规范声明 SSE；当前流生成变体仍在实现，不把普通 HTTP 文本解码当作 .stream 支持。'
        });
      if (Object.hasOwn(response.content, '*/*'))
        issues.push({
          level: 'INFO',
          code: 'MEDIA_WILDCARD',
          operationKeys: [item.identity],
          message: '媒体声明为通配符；代码生成和运行期解码需按实际声明/策略核对。'
        });
      const json = response.content['application/json'];
      if (isRecord(json) && isRecord(json.schema)) {
        successSchemas++;
        const schema = resolvedObject(subject.canonical, json.schema, source.id);
        if (
          isRecord(schema.properties) &&
          Object.hasOwn(schema.properties, 'code') &&
          Object.hasOwn(schema.properties, 'data') &&
          (Object.hasOwn(schema.properties, 'msg') || Object.hasOwn(schema.properties, 'message'))
        )
          envelopes++;
      }
    }
    const tags = Array.isArray(item.operation.tags) ? item.operation.tags : [];
    if (
      tags.some(
        tag => typeof tag === 'string' && /[^\x00-\x7F]/u.test(tag) && !Object.hasOwn(source.grouping.aliases, tag)
      )
    )
      issues.push({
        level: 'INFO',
        code: 'GROUP_ALIAS_OPTIONAL',
        operationKeys: [item.identity],
        message: '非 ASCII tag 没有分组别名；可审阅路径退化分组，不要求每个接口手工定义。'
      });
  }
  if (successSchemas && envelopes / successSchemas >= 0.5)
    issues.push({
      level: 'INFO',
      code: 'UNWRAP_OPTIONAL',
      operationKeys: [],
      message:
        '多数 JSON 成功响应为 envelope；默认完整结构已保留准确类型，unwrap 始终可选，不能默认按业务 code 判失败。'
    });
  /** @type {Record<string,import('../model/api-names.js').OperationName>} */
  let naming = {};
  let partial = false;
  try {
    naming = resolveNames(items, source, adopted).suggestions;
  } catch (error) {
    if (!(error instanceof CliError) || !error.diagnostic.code.startsWith('GENERATION_NAME_')) throw error;
    partial = true;
    issues.push({
      level: 'BLOCKER',
      code: error.diagnostic.code,
      operationKeys: [],
      message: '派生命名存在无效/碰撞；请审阅后配置显式 alias，工具不自动追加编号。'
    });
  }
  const metadata = {
    suggestionVersion: 1,
    specSha256: subject.specSha256,
    generationInputsSha256: subject.generationInputsSha256,
    profile: { normalizerVersion, ruleSetVersion: 'ae-suggestions/1.0.0' },
    analysis: partial ? 'partial' : 'complete'
  };
  return {
    aliases: {
      ...metadata,
      operationAliases: {},
      nameCandidates: naming,
      issues: issues.filter(
        issue => issue.code.includes('NAME') || ['GROUP_ALIAS_OPTIONAL', 'OPERATION_ID_DERIVED'].includes(issue.code)
      )
    },
    policy: {
      ...metadata,
      blockers: issues.filter(issue => issue.level === 'BLOCKER').flatMap(issue => issue.operationKeys),
      operationPolicy,
      authReview,
      issues
    }
  };
}

/** Rebuild only known tool suggestion files, never host config or unrelated notes.
 * @param {string} root @param {string} sourceId @param {ReturnType<typeof sourceSuggestions>} suggestions
 * @returns {Promise<import('../transaction/transaction-types.js').Write[]>}
 */
export async function suggestionWrites(root, sourceId, suggestions) {
  const writes = [];
  for (const [name, value] of Object.entries({
    'nds-api.aliases.suggested.json': suggestions.aliases,
    'operation-policy.suggested.json': suggestions.policy
  })) {
    const path = `.nds-api/suggested/${sourceId}/${name}`,
      old = await readDataFile(root, path);
    writes.push({
      path,
      role: /** @type {const} */ ('state'),
      expectedSha256: old ? sha256(old) : null,
      content: stableJSON(value)
    });
  }
  return writes;
}
