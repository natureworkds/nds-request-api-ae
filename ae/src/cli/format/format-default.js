import { format } from 'oxfmt';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { fail } from '../foundation/diagnostics.js';
import { assertFormattingOnly } from './format-integrity.js';
const require = createRequire(import.meta.url);
const version = JSON.parse(readFileSync(require.resolve('oxfmt/package.json'), 'utf8')).version;
const expectedVersion = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).dependencies
  .oxfmt;
if (version !== expectedVersion)
  fail('FORMAT_VERSION_INVALID', 'AE 固定格式器的实际版本与锁定版本不符。', { stage: 'formatting' });
/** @type {import('oxfmt').FormatConfig} */
const options = Object.freeze({
  printWidth: 120,
  tabWidth: 2,
  useTabs: false,
  singleQuote: true,
  semi: true,
  trailingComma: 'none',
  arrowParens: 'avoid',
  endOfLine: 'lf',
  sortImports: false,
  embeddedLanguageFormatting: 'off'
});
export const defaultFormatterProfile = Object.freeze({
  provider: 'ae',
  name: 'oxfmt',
  version,
  configSha256: sha256(stableJSON(options)),
  dependenciesSha256: sha256(stableJSON({ oxfmt: version }))
});

/** AE fixed fallback only; host selection/config adapters are a separate layer.
 * The caller passes the future project-relative path, never the preview-directory path.
 * @param {string} finalPath @param {string} input
 */
export async function formatDefault(finalPath, input) {
  let result;
  try {
    result = await format(finalPath, input, options);
  } catch {
    fail('FORMAT_FAILED', '固定 Oxfmt 无法格式化此生成文件。', { stage: 'formatting', documentId: finalPath });
  }
  if (result.errors.length)
    fail('FORMAT_FAILED', '固定 Oxfmt 报告解析或格式化错误。', { stage: 'formatting', documentId: finalPath });
  const code = result.code.replace(/\r\n?/gu, '\n').replace(/\n*$/u, '\n');
  assertFormattingOnly(finalPath, input, code);
  return { code, formatter: defaultFormatterProfile };
}
