import { readRootConfigSnapshot } from '../sources/source-config.js';
import { selectSources, planSources } from './source-plan.js';
import { sourceStates } from '../snapshots/source-snapshot.js';
import { acquireProjectLock } from '../transaction/project-lock.js';
import { recoverTransactions } from '../transaction/transaction-recovery.js';
import { commitTransaction } from '../transaction/transaction.js';
import { assertReadOnly } from '../transaction/transaction-journal.js';
import { initConfig } from './init-config.js';
import { fail } from '../foundation/diagnostics.js';
import { renderReports, writeReportOutput } from './command-output.js';
/** @typedef {{stdout:(text:string)=>void,stderr:(text:string)=>void}} Output */

/** Argument parsing has completed before this module is loaded.
 * @param {string} root @param {import('./arguments.js').Arguments} args @param {Output} output
 * @param {NodeJS.ProcessEnv} [environment]
 */
export async function executeCommand(root, args, output, environment = process.env) {
  const snapshot = args.command === 'init' ? null : await readRootConfigSnapshot(root);
  const requested = snapshot ? selectSources(args, snapshot.config) : [];
  const lock = await acquireProjectLock(root);
  try {
    const recovered = await recoverTransactions(root, lock);
    for (const item of recovered) output.stderr(`recovery: ${item.operation} ${item.transactionId} ${item.result}\n`);
    if (args.command === 'init') {
      const result = await initConfig(root);
      output.stdout(
        result.created
          ? '已创建 nds-api.config.json；填写 source 后执行 nds-api pull。\n'
          : '已保留现有 nds-api.config.json。\n'
      );
      return 0;
    }
    if (!snapshot) fail('CONFIG_READ_FAILED', '缺少已冻结配置。');
    await assertReadOnly(root, snapshot.readOnly);
    const config = snapshot.config,
      states = await sourceStates(root, requested),
      plan = planSources(args, config, states);
    const ids = plan.actionableSourceIds;
    output.stderr(`requested: ${plan.requestedSourceIds.join(', ')}; actionable: ${ids.join(', ') || '(none)'}\n`);
    for (const skipped of plan.skipped) output.stderr(`skip ${skipped.sourceId}: ${skipped.reason}\n`);
    if (!ids.length) {
      const message = '没有待处理候选。\n';
      await assertReadOnly(root, snapshot.readOnly);
      if (args.out) await writeReportOutput(root, args.out, message, config);
      else output.stdout(message);
      return 0;
    }
    await lock.acquireSources(ids);
    /** @type {import('../reports/report-types.js').ChangeReport[]} */
    let reports = [];
    let published = false;
    if (args.command === 'check' || args.command === 'pull') {
      const { prepareCurrentSources } = await import('../workflow/candidate-plan.js');
      const prepared = await prepareCurrentSources(root, config, ids, args.command, environment);
      await assertReadOnly(root, { ...snapshot.readOnly, ...prepared.readOnly });
      if (args.command === 'check') {
        for (const result of prepared.results)
          output.stdout(
            `${result.sourceId}: ${result.adopted ? '已采用过' : '首次未采用'}; spec ${result.specChanged ? 'changed' : 'unchanged'}; naming ${result.generationInputsMissing ? 'unknown' : result.namingChanged ? 'changed' : 'unchanged'}; config ${result.generationInputsMissing ? 'unknown (historical inputs missing)' : result.generationConfigChanged ? 'changed' : 'unchanged'}\n`
          );
        output.stderr('check 只比较规范与配置事实，不运行完整兼容分析，不写候选或自动采用。\n');
        return 0;
      }
      if (args.command === 'pull') {
        await commitTransaction(root, lock, {
          operation: 'pull',
          sourceIds: ids,
          outputRoots: [],
          writes: prepared.writes,
          readOnly: { ...snapshot.readOnly, ...prepared.readOnly }
        });
        published = true;
      }
      reports = prepared.results.flatMap(result => (result.report ? [result.report] : []));
      for (const result of prepared.results)
        output.stderr(
          `${result.sourceId}: ${result.generationInputsMissing ? '历史生成输入缺失，不能确认命名/配置等同' : result.changed ? '发现规范/命名变化' : '规范/命名未变'}${result.adopted ? '' : '（尚未采用）'}\n`
        );
      const changed = prepared.results.filter(result => result.changed).map(result => result.sourceId);
      if (args.command === 'pull' && changed.length)
        output.stderr(
          `候选由使用者自主采用；按需要执行 nds-api diff/apply ${changed.map(id => '--source ' + id).join(' ')}。\n`
        );
    } else if (args.command === 'discard') {
      const { prepareDiscardCandidates } = await import('../workflow/candidate-plan.js');
      const prepared = await prepareDiscardCandidates(root, ids);
      await commitTransaction(root, lock, {
        operation: 'discard',
        sourceIds: ids,
        outputRoots: [],
        writes: prepared.writes,
        readOnly: snapshot.readOnly
      });
      output.stdout(`已丢弃候选: ${ids.join(', ')}；基线和正式 API 保留。\n`);
      return 0;
    } else if (args.command === 'diff' && !args.code) {
      const { reviewingInput } = await import('../workflow/candidate-plan.js');
      const { createChangeReport } = await import('../reports/change-report.js');
      for (const id of ids) {
        const source = config.sources.find(source => source.id === id);
        if (!source) fail('CLI_SOURCE_UNKNOWN', 'source 不存在。', { sourceId: id, exitCode: 2 });
        const input = await reviewingInput(root, source, config.formatting);
        const report = await createChangeReport(input.baseline, input.candidate, source);
        reports.push(report);
        await assertReadOnly(root, input.readOnly);
      }
    } else {
      const { prepareAdoption, prepareRegeneration } = await import('../workflow/adoption-plan.js');
      if (args.command === 'generate') {
        const prepared = await prepareRegeneration(root, config, ids);
        await prepared.assertEnvironment();
        await assertReadOnly(root, { ...snapshot.readOnly, ...prepared.readOnly });
        if (!args.preview) {
          await commitTransaction(root, lock, {
            operation: 'generate',
            sourceIds: ids,
            outputRoots: prepared.outputRoots,
            writes: prepared.writes,
            readOnly: { ...snapshot.readOnly, ...prepared.readOnly }
          });
          published = true;
        }
        reports = prepared.reports;
        output.stderr(`preview: ${prepared.stageRelative}; ${args.preview ? '未安装正式产物' : '基线保持只读'}\n`);
      } else {
        const kind = args.command === 'apply' ? 'adoption' : 'candidate-diff';
        const prepared = await prepareAdoption(
          root,
          config,
          ids,
          { acceptRenames: args.acceptRenames, acceptMoves: args.acceptMoves },
          kind
        );
        await prepared.assertEnvironment();
        await assertReadOnly(root, { ...snapshot.readOnly, ...prepared.readOnly });
        if (args.command === 'apply') {
          await commitTransaction(root, lock, {
            operation: 'apply',
            sourceIds: ids,
            outputRoots: prepared.outputRoots,
            writes: prepared.writes,
            readOnly: { ...snapshot.readOnly, ...prepared.readOnly },
            cleanup: prepared.cleanup
          });
          published = true;
        }
        reports = prepared.reports;
        output.stderr(`preview: ${prepared.stageRelative}\n`);
      }
    }
    // Commit already fenced all inputs before recording COMMITTED. A later host
    // edit must not turn a completed publish into an apparent pre-commit failure.
    if (!published) await assertReadOnly(root, snapshot.readOnly);
    else output.stderr(`committed: ${args.command}; sources: ${ids.join(', ')}\n`);
    const body = renderReports(reports, args.format, args.withDocs);
    if (args.out) await writeReportOutput(root, args.out, body, config);
    else output.stdout(body);
    return 0;
  } finally {
    await lock.release();
  }
}
