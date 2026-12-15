import { parseArguments, helpText } from './arguments.js';
import { CliError } from '../foundation/diagnostics.js';

/** Parse/help cannot load config, recovery, credentials, runtime or tool environments.
 * @param {readonly string[]} argv @param {{root?:string,stdout?:(text:string)=>void,stderr?:(text:string)=>void,environment?:NodeJS.ProcessEnv}} [options]
 */
export async function runNdsCli(argv = process.argv.slice(2), options = {}) {
  const stdout = options.stdout ?? (text => process.stdout.write(text)),
    stderr = options.stderr ?? (text => process.stderr.write(text));
  try {
    const args = parseArguments(argv);
    if (args.help) {
      stdout(helpText);
      return 0;
    }
    const { executeCommand } = await import('./command-coordinator.js');
    return await executeCommand(
      options.root ?? process.cwd(),
      args,
      { stdout, stderr },
      options.environment ?? process.env
    );
  } catch (error) {
    if (error instanceof CliError) {
      stderr(JSON.stringify(error.diagnostic) + '\n');
      return error.exitCode;
    }
    stderr(
      JSON.stringify({
        code: 'CLI_EXECUTION_FAILED',
        level: 'error',
        stage: 'execution',
        message: '命令执行失败；不能推断正式文件均未变化，请按日志恢复结果核对。',
        suggestion: '核对输入、安装环境及项目事务记录；未识别的底层异常内容未直接输出。'
      }) + '\n'
    );
    return 1;
  }
}
