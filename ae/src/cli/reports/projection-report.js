import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
/** Generation facts are response views, never inferred runtime values or new adoption gates.
 * @param {import('./report-types.js').ChangeReport} report
 * @param {Awaited<ReturnType<import('../generation/generator.js').prepareGeneratedTree>>[number]} updated
 */
export function addProjectionReport(report, updated) {
  const views = updated.projectionDiagnostics;
  const rules = Array.isArray(updated.source.response?.unwrap) ? updated.source.response.unwrap : [];
  const used = new Set(views.map(view => view.selectedRule).filter(value => value !== null));
  const unusedRules = rules.flatMap((_, i) => (used.has(i) ? [] : [i]));
  const evidence = { unit: 'response-views', enabled: rules.length > 0, viewCount: views.length, views, unusedRules };
  report.projection = evidence;
  if (!rules.length) return;
  report.findings.push({
    id: sha256(
      stableJSON({ projection: evidence, profile: report.profile.analysisProfileSha256, sourceId: updated.source.id })
    ),
    ruleId: 'CLIENT_PROJECTION_PLAN',
    severity: 'INFO',
    scope: 'client',
    direction: 'response',
    compatibility: 'not-applicable',
    operationKeys: [...new Set(views.map(view => view.operationKey))].sort(),
    generatedSymbols: [],
    locations: { before: null, after: null },
    reasonCode: 'PROJECTION_VIEWS_COMPILED',
    message: `已按响应视图编译可选投影：${views.length}个视图，${unusedRules.length}条规则未选中。`,
    impact: '原始body保留；默认data按显式配置生成。未匹配/非适用原样，遮蔽或未使用规则仅提示。',
    actions: [
      { code: 'REVIEW_PROJECTION', message: '核对所选规则和实际宿主调用，自主决定采用；不自动回写配置或基线。' }
    ],
    evidence
  });
}
