/** Native findings are evidence, not AE severity decisions. Unknown ids stay REVIEW.
 * @typedef {{ruleId:string,severity:'BREAKING'|'REVIEW'|'INFO',direction:'request'|'response'|'security'|'none',compatibility:'breaking'|'compatible'|'unknown'|'not-applicable',message:string,impact:string}} Rule
 */
/** @param {string} ruleId @param {Rule['severity']} severity @param {Rule['direction']} direction @param {string} message @param {string} impact @returns {Rule} */
const rule = (ruleId, severity, direction, message, impact) => ({
  ruleId,
  severity,
  direction,
  compatibility: severity === 'BREAKING' ? 'breaking' : severity === 'INFO' ? 'compatible' : 'unknown',
  message,
  impact
});

/** @param {string} id @returns {Rule} */
export function classifyEngineChange(id) {
  if (id === 'endpoint-added')
    return rule('OPERATION_ADDED', 'INFO', 'none', '新增 operation。', '旧调用保持不变，可按需采用新增接口。');
  if (['api-path-removed', 'api-operation-removed'].includes(id))
    return rule('OPERATION_REMOVED', 'BREAKING', 'none', '删除已有 operation。', '旧客户端调用的接口可能不再存在。');
  if (
    /^(?:new-required-request-(?:parameter|property|header-property|default-parameter-to-existing-path)|request-(?:body|parameter|property|header-property)-became-required(?:-with-default)?|new-required-request-property-with-default|request-body-added-required)$/u.test(
      id
    )
  )
    return rule(
      'REQUEST_REQUIRED_ADDED',
      'BREAKING',
      'request',
      '已有接口增加了请求必填要求。',
      '旧请求可能缺少服务端新增的必填内容。'
    );
  if (/^request-(?:body|parameter|property)-became-optional$/u.test(id))
    return rule('REQUEST_REQUIRED_RELAXED', 'INFO', 'request', '请求必填要求放宽。', '原先有效的请求仍满足该项要求。');
  if (id === 'response-property-became-optional' || id === 'response-required-property-removed')
    return rule(
      'RESPONSE_REQUIRED_LOST',
      'BREAKING',
      'response',
      '响应不再保证已有必填字段。',
      '旧客户端直接访问此字段可能失败。'
    );
  if (/^response-(?:property-became-required|required-property-added)$/u.test(id))
    return rule(
      'RESPONSE_REQUIRED_STRENGTHENED',
      'INFO',
      'response',
      '响应加强必填字段保证。',
      '该项不会减少旧客户端可依赖的已有保证；同时检查其他字段约束变化。'
    );
  if (/^request-(?:body|parameter|property)-(?:enum-value-removed|became-enum|became-not-nullable)$/u.test(id))
    return rule(
      'REQUEST_DOMAIN_NARROWED',
      'BREAKING',
      'request',
      '请求允许值域收窄。',
      '原先有效的部分请求现在可能被拒绝。'
    );
  if (/^request-(?:body|parameter|property)-(?:enum-value-added|became-nullable)$/u.test(id))
    return rule('REQUEST_DOMAIN_WIDENED', 'INFO', 'request', '请求允许值域扩大。', '旧请求在此项约束下仍然有效。');
  if (/^response-(?:body|property)-(?:enum-value-added|became-nullable)$/u.test(id))
    return rule(
      'RESPONSE_DOMAIN_WIDENED',
      'BREAKING',
      'response',
      '响应可能返回旧契约之外的值。',
      '旧客户端的枚举穷举或非空假设可能失败。'
    );
  if (/^response-(?:body|property)-(?:enum-value-removed|became-not-nullable)$/u.test(id))
    return rule(
      'RESPONSE_DOMAIN_NARROWED',
      'INFO',
      'response',
      '响应允许值域收窄。',
      '新响应仍落在旧客户端已知的值域内。'
    );
  if (/^response-(?:success|non-success)-status-removed$/u.test(id))
    return rule(
      'STATUS_MEDIA_WITHDRAWN',
      'BREAKING',
      'response',
      '移除已声明的响应状态。',
      '旧客户端依赖的成功或错误响应分支不再受保证。'
    );
  if (/type-changed|serialization|style-changed|explode-changed/u.test(id))
    return rule(
      'TYPE_OR_SERIALIZATION_CHANGED',
      'REVIEW',
      id.startsWith('response') ? 'response' : 'request',
      '类型或序列化方式变化。',
      '需要复核旧请求集合与旧响应假设；尚不能证明方向性兼容。'
    );
  return rule(
    'UNCLASSIFIED_CONTRACT_CHANGE',
    'REVIEW',
    /security/u.test(id)
      ? 'security'
      : id.startsWith('request')
        ? 'request'
        : id.startsWith('response')
          ? 'response'
          : 'none',
    '检测到尚未充分证明兼容性的契约变化。',
    '工具保留待复核结论，不将引擎等级直接解释为 AE 的兼容性证明。'
  );
}
