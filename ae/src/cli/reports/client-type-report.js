import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
/** @typedef {Awaited<ReturnType<import('../workflow/generation-plan.js').prepareGeneration>>} Generation */
/** @param {import('./report-types.js').ChangeReport} report @param {Generation} generation @param {string} sourceId @param {import('./report-types.js').Snapshot|null} baseline */
export function addClientTypes(report, generation, sourceId, baseline) {
  const comparison = generation.clientTypes;
  const facts = comparison.facts.filter(fact => fact.sourceId === sourceId);
  /** @type {Map<string,import('./report-types.js').Finding>} */
  const aggregated = new Map();
  /** @type {Map<string,{codes:Set<number>,paths:Map<string,string[]>}>} */
  const consumers = new Map();
  for (const fact of facts) {
    const id = sha256(
      stableJSON({
        inputs: report.inputs,
        profile: report.profile.analysisProfileSha256,
        rule: fact.ruleId,
        facet: fact.facet,
        operations: fact.operationKeys,
        symbols: fact.generatedSymbols,
        before: fact.before,
        after: fact.after,
        evidence: fact.evidence
      })
    );
    if (fact.consumerEvidence) {
      const item = consumers.get(id) ?? { codes: new Set(), paths: new Map() };
      for (const code of fact.consumerEvidence.candidateTsCodes) item.codes.add(code);
      for (const path of fact.consumerEvidence.memberPaths) item.paths.set(JSON.stringify(path), path);
      consumers.set(id, item);
    }
    const consumer = consumers.get(id);
    const consumerDetail = consumer
      ? {
          baselineAccepted: true,
          candidateTsCodes: [...consumer.codes].sort((a, b) => a - b),
          memberPaths: [...consumer.paths].sort().map(([, path]) => path)
        }
      : undefined;
    const label = {
      parameters: '请求参数',
      'default-data': '默认返回数据',
      'raw-body': '原始响应体',
      'full-response': '完整HTTP响应/状态关联',
      'error-model': '错误模型/状态守卫',
      signature: '调用签名',
      'public-type': '公开模型',
      'public-value': '公开常量值/成员',
      binding: 'source/origin绑定',
      'stream-event': 'SSE消息数据'
    }[fact.facet];
    const existing = aggregated.get(id);
    if (existing) {
      if (fact.severity === 'BREAKING') {
        existing.severity = 'BREAKING';
        existing.compatibility = 'breaking';
        existing.reasonCode = fact.reasonCode;
        existing.message = `${label}发生变化：${fact.reasonCode}。`;
        existing.impact =
          '当前共同依赖环境下，旧参数/消费/公开模型用法有真实TypeScript拒绝依据；不表示后端接口同时删除。';
        existing.evidence = {
          ...(existing.evidence && typeof existing.evidence === 'object' ? existing.evidence : {}),
          ...(consumerDetail ? { consumer: consumerDetail } : {})
        };
      }
      continue;
    }
    const finding = {
      id,
      ruleId: fact.ruleId,
      severity: fact.severity,
      scope: /** @type {const} */ ('client'),
      direction: /** @type {const} */ ('none'),
      compatibility: fact.compatibility,
      operationKeys: fact.operationKeys,
      generatedSymbols: fact.generatedSymbols,
      locations: { before: null, after: null },
      reasonCode: fact.reasonCode,
      message: `${label}发生变化：${fact.reasonCode}。`,
      impact:
        fact.severity === 'BREAKING'
          ? '当前共同依赖环境下，旧参数/消费/公开模型用法有真实TypeScript拒绝依据；不表示后端接口同时删除。'
          : fact.severity === 'REVIEW'
            ? '生成绑定或未证明的结构需要复核；工具不推导部署、认证或业务语义。'
            : '在本次明确的TypeScript赋值/消费检查范围内兼容；不证明所有条件类型或运行时行为不变。',
      actions: [
        {
          code:
            fact.facet === 'parameters'
              ? 'UPDATE_INPUT'
              : fact.facet === 'binding'
                ? 'REVIEW_CONFIG'
                : 'CHECK_CALL_SITES',
          message: '核对列出的生成符号、类型用法和宿主诊断后自主决定采用；工具不改业务源码。'
        }
      ],
      evidence: {
        facet: fact.facet,
        generatedLocations: { before: fact.before, after: fact.after },
        comparison: fact.evidence,
        ...(consumerDetail ? { consumer: consumerDetail } : {})
      }
    };
    aggregated.set(id, finding);
  }
  report.findings.push(...aggregated.values());
  const state = comparison.sourceStatus[sourceId] ?? 'partial';
  const technicalFailure = comparison.issues.some(issue =>
    [
      'CLIENT_TYPE_TIMEOUT',
      'CLIENT_TYPE_WORKER_FAILED',
      'CLIENT_TYPE_WORKER_EXITED',
      'CLIENT_TYPE_RESULT_INVALID',
      'CLIENT_TYPE_CHECK_FAILED'
    ].includes(issue.code)
  );
  const historyMissing = baseline !== null && !baseline.generationInputsSha256;
  report.clientComparison = {
    version: 1,
    scope: 'source',
    sourceId,
    status: technicalFailure ? 'failed' : state,
    basis: comparison.basis,
    typescriptVersion: comparison.typescriptVersion,
    optionsSha256: comparison.optionsSha256,
    dependencySha256: comparison.dependencySha256,
    inputSha256: comparison.inputSha256,
    preparedProjectCounts: comparison.counts,
    findings: aggregated.size,
    history: historyMissing ? 'adopted-generation-inputs-missing' : 'actual-formal-bytes'
  };
  report.analysis.client = technicalFailure
    ? 'failed'
    : state !== 'partial' &&
        generation.hostImpact.status === 'complete' &&
        !historyMissing &&
        !facts.some(fact => fact.compatibility === 'unknown')
      ? 'complete'
      : 'partial';
  for (const issue of comparison.issues.filter(issue => !issue.sourceId || issue.sourceId === sourceId))
    report.analysis.issues.push({ scope: 'client', code: issue.code, level: 'warning', message: issue.message });
  if (historyMissing)
    report.analysis.issues.push({
      scope: 'client',
      code: 'CLIENT_HISTORY_INPUTS_MISSING',
      level: 'warning',
      message: '已比较真实正式G的可用类型；缺少历史采用输入，不能用当前配置伪造历史客户端或完整隔离变更原因。'
    });
  const previous = generation.previous.manifest?.sources[sourceId],
    current = generation.manifest.sources[sourceId];
  const profiles = (/** @type {import('../snapshots/manifest-types.js').Manifest|null} */ manifest) =>
    [
      ...new Set(
        Object.values(manifest?.files ?? {})
          .filter(file => file.sourceIds.includes(sourceId))
          .map(file => file.profileId)
      )
    ].sort();
  if (
    previous &&
    current &&
    (previous.configSha256 !== current.configSha256 ||
      stableJSON(profiles(generation.previous.manifest)) !== stableJSON(profiles(generation.manifest)))
  ) {
    report.findings.push({
      id: sha256(
        stableJSON({
          inputs: report.inputs,
          profile: report.profile.analysisProfileSha256,
          rule: 'GENERATION_ENVIRONMENT_CHANGED'
        })
      ),
      ruleId: 'GENERATION_ENVIRONMENT_CHANGED',
      severity: 'REVIEW',
      compatibility: 'not-applicable',
      scope: 'client',
      direction: 'none',
      operationKeys: [],
      generatedSymbols: [],
      locations: { before: null, after: null },
      reasonCode: 'GENERATION_INPUT_OR_PROFILE_CHANGED',
      message: '实际生成配置、工具/模板或格式profile变化。',
      impact: '这是生成环境变化，不自动归因到服务端；类型比较基于当前实际正式G和同一当前依赖。',
      actions: [{ code: 'REVIEW_GENERATED_API', message: '结合L4代码、当前profile及类型报告核对，不自动采用。' }]
    });
  }
}
