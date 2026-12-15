import path from 'node:path';
import { isRecord, fail } from '../foundation/diagnostics.js';
import { stableJSON } from '../sources/source-normalize.js';
import { atomicFile, readDataFile, sha256 } from '../foundation/local-files.js';
/** @param {string} text */
const display = text => text.replace(/[\x00-\x1f\x7f]/gu, ' ').replace(/<[^>]*>/gu, '');
/** @param {readonly import('../reports/report-types.js').ChangeReport[]} reports @param {'text'|'json'|'markdown'} format @param {boolean} withDocs */
export function renderReports(reports, format, withDocs = false) {
  if (format === 'json') {
    if (reports.length !== 1)
      fail('CLI_REPORT_SCOPE_INVALID', 'JSON 输出需要一个 source 报告。', { exitCode: 2, stage: 'reporting' });
    return stableJSON(reports[0]);
  }
  const sections = reports.map(report => {
    const counts = report.summary.counts;
    const lines = [
      `${format === 'markdown' ? '## ' : ''}${report.sourceId}: BREAKING ${counts.BREAKING} · REVIEW ${counts.REVIEW} · INFO ${counts.INFO}`,
      `analysis ${report.analysis.status}; api ${report.analysis.api}; client ${report.analysis.client}`
    ];
    for (const finding of report.findings.slice(0, 100)) {
      lines.push(
        `${finding.severity} ${finding.ruleId} ${finding.operationKeys.map(display).join(', ')} — ${display(finding.message)}`
      );
      lines.push(`  impact: ${display(finding.impact)}`);
      for (const action of finding.actions) lines.push(`  ${display(action.code)}: ${display(action.message)}`);
      for (const [side, location] of Object.entries(finding.locations))
        lines.push(`  ${side}: ${location ? display(location.documentId + '#' + location.pointer) : 'unavailable'}`);
      if (finding.generatedSymbols.length) lines.push(`  symbols: ${finding.generatedSymbols.map(display).join(', ')}`);
      const evidence = isRecord(finding.evidence) ? finding.evidence : {};
      if (isRecord(evidence.generatedLocations))
        for (const [side, location] of Object.entries(evidence.generatedLocations))
          if (isRecord(location))
            lines.push(`  generated ${side}: ${display(String(location.file))}:${location.line}:${location.column}`);
      const consumer = isRecord(evidence.consumer) ? evidence.consumer : {};
      const paths = [
        ...(Array.isArray(consumer.memberPaths) ? consumer.memberPaths : []),
        ...(isRecord(evidence.comparison) && Array.isArray(evidence.comparison.requiredPaths)
          ? evidence.comparison.requiredPaths
          : [])
      ];
      if (paths.length)
        lines.push(
          `  members: ${paths
            .slice(0, 12)
            .map(value => display(JSON.stringify(value)))
            .join(', ')}`
        );
      if (Array.isArray(consumer.candidateTsCodes))
        lines.push(
          `  consumer: baseline accepted; candidate ${consumer.candidateTsCodes.map(value => 'TS' + Number(value)).join(', ')}`
        );
      const changes =
        isRecord(finding.evidence) && Array.isArray(finding.evidence.changes) ? finding.evidence.changes : [];
      for (const change of changes.slice(0, 12))
        if (isRecord(change))
          lines.push(
            `  canonical change ${display(String(change.key ?? 'contract'))}: ${display(String(change.beforePointer ?? ''))} -> ${display(String(change.afterPointer ?? ''))}`
          );
      if (changes.length > 12)
        lines.push(`  canonical changes shown 12 / total ${changes.length}; full JSON preserves all`);
    }
    if (report.findings.length > 100) lines.push(`shown 100 / total ${report.findings.length}`);
    for (const issue of report.analysis.issues)
      lines.push(`${issue.level.toUpperCase()} ${issue.code}: ${display(issue.message)}`);
    for (const diagnostic of report.serverDiagnostics)
      lines.push(`${diagnostic.level.toUpperCase()} ${diagnostic.code}: ${display(diagnostic.message)}`);
    if (report.codePreview)
      lines.push(`code ${report.codePreview.classification ?? 'UNCHANGED'}; ${report.codePreview.files.length} paths`);
    if (withDocs && isRecord(report.operationSummaries))
      for (const [identity, summary] of Object.entries(report.operationSummaries))
        if (typeof summary === 'string') lines.push(`DOC ${display(identity)}: ${display(summary).slice(0, 1000)}`);
    return lines.join('\n');
  });
  const shared = new Set(reports.flatMap(report => report.codePreview?.files.map(file => file.path) ?? []));
  return sections.join('\n\n') + (shared.size ? `\n\nunique changed paths: ${shared.size}` : '') + '\n';
}

/** Explicit report output is project-local and cannot overwrite known inputs or generated files.
 * @param {string} root @param {string} output @param {string} text @param {ReturnType<import('../sources/source-config.js').validateRootConfig>} config
 */
export async function writeReportOutput(root, output, text, config) {
  const file = path.posix.normalize(output.replaceAll('\\', '/'));
  const protectedPath =
    file === 'nds-api.config.json' ||
    file === 'package.json' ||
    file === 'pnpm-lock.yaml' ||
    file.startsWith('src/api/') ||
    (file.startsWith('.nds-api/') && !file.startsWith('.nds-api/reports/')) ||
    config.sources.some(
      source =>
        file === source.output ||
        file.startsWith(source.output + '/') ||
        (source.spec.type === 'file' && path.resolve(root, file) === path.resolve(root, source.spec.path ?? ''))
    );
  if (protectedPath || !/(?:\.json|\.md|\.txt)$/u.test(file))
    fail('CLI_REPORT_OUTPUT_INVALID', '报告目标不能覆盖配置、来源或生成代码；请使用独立 .json/.md/.txt 报告路径。', {
      stage: 'reporting',
      documentId: 'cli'
    });
  if (/^\.nds-api\/reports\/[^/]+\/[a-f0-9]{64}\.json$/u.test(file))
    fail('CLI_REPORT_OUTPUT_INVALID', '内容地址归档由 apply 管理，请使用独立报告文件名。', { stage: 'reporting' });
  const old = await readDataFile(root, file),
    expected = old ? sha256(old) : null;
  await atomicFile(root, file, text, 0o600, async () => {
    const current = await readDataFile(root, file);
    if ((current ? sha256(current) : null) !== expected)
      fail('CLI_INPUT_CHANGED', '报告目标在写入前变化。', { stage: 'reporting', documentId: file });
  });
}
