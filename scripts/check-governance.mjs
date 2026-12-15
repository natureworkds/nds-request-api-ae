import { archivedLinks } from './governance/archived-links.mjs';
import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectSize, validateError } from './governance/policy.mjs';
import { checkDirectories } from './governance/directories.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFile(path.join(root, file), 'utf8');
const config = JSON.parse(await read('config/governance-exceptions.json'));
const excluded = new Set([
  '.git',
  '.quasar',
  'node_modules',
  'dist',
  'coverage',
  '.codex',
  '.claude',
  '.workbuddy',
  'test-results',
  'playwright-report'
]);
const relocated = archivedLinks(await read('docs/development/archived-source-links.md'));
const failures = [];
const warnings = [];
failures.push(...(await checkDirectories(root, JSON.parse(await read('config/directory-policy.json')))));

async function walk(directory) {
  const files = [];
  for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const relative = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(relative)));
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}

for (const file of await walk('')) {
  if (!/\.(?:[cm]?[jt]sx?|vue)$/u.test(file)) continue;
  if (config.generatedFiles.includes(file)) continue;
  const status = inspectSize(file, await read(file), config.migrationBaseline);
  if (status.level === 'error') failures.push(`${file}: ${status.lines} 非空行，超过 500 或历史上限`);
  if (status.level === 'warning') warnings.push(`${file}: ${status.lines} 行，修改时评估职责`);
}

const agents = await read('AGENTS.md');
if (agents.split(/\r?\n/u).length > 120 || Buffer.byteLength(agents) > 8192) failures.push('AGENTS.md 超过入口预算');
for (const required of [
  '.cursor/rules/00-project.mdc',
  'docs/memory/index.md',
  'docs/knowledge/index.md',
  'docs/tasks/current.md',
  'docs/development/agent-governance.md',
  'docs/decisions/index.md'
]) {
  await access(path.join(root, required));
}
const memory = JSON.parse(await read('docs/memory/error-index.json'));
if (memory.schemaVersion !== 1 || !Array.isArray(memory.errors)) failures.push('记忆 schema 无效');
const ids = new Set();
for (const error of memory.errors ?? []) {
  if (ids.has(error.id)) failures.push(`重复记忆 ID: ${error.id}`);
  ids.add(error.id);
  failures.push(...validateError(error).map(message => `${error.id}: ${message}`));
  if (error.path) await access(path.join(root, 'docs/memory', error.path));
}
for (const file of (await walk('docs')).filter(file => /\.(?:md|template)$/u.test(file))) {
  // 只扫描新治理文档；继承的上游业务文档在 V1 剥离时单独处理。
  if (!/^docs\/(?:development|memory|knowledge|tasks|decisions|verification)\//u.test(file)) continue;
  const content = await read(file);
  for (const match of content.matchAll(/\]\((\.[^#)]+)(?:#[^)]*)?\)/gu)) {
    const target = path.resolve(root, path.dirname(file), match[1]);
    if (!target.startsWith(root + path.sep)) failures.push(`${file}: 链接越界`);
    else {
      const source = path.relative(root, target).split(path.sep).join('/');
      const current = relocated(file, content, source);
      await access(current ? path.join(root, current) : target).catch(() => failures.push(`${file}: 断链 ${match[1]}`));
    }
  }
}
console.log(
  `治理检查：${warnings.length} 项拆分提示、${Object.keys(config.migrationBaseline).length} 项迁移基线、${memory.errors.length} 条错误记忆`
);
warnings.slice(0, 12).forEach(message => console.warn(`提示 ${message}`));
if (failures.length) {
  failures.forEach(message => console.error(message));
  process.exitCode = 1;
} else console.log('治理硬门禁通过；提示不等于硬失败，语义审查仍需人工判断。');
