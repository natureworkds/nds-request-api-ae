const SOURCE = /\.(?:[cm]?[jt]sx?|vue)$/u;
const TYPES = 'feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert';
const HEADER = new RegExp(`^(?:${TYPES})(?:\\([a-z][a-z0-9/-]*\\))?!?: (.+)$`, 'u');

export function countLines(content) {
  return content.split(/\r?\n/u).filter(line => line.trim().length).length;
}

export function inspectSize(path, content, baseline = {}) {
  const lines = countLines(content);
  if (!SOURCE.test(path)) return { level: 'ignored', lines };
  if (lines <= 300) return { level: 'ok', lines };
  if (lines <= 500) return { level: 'warning', lines };
  if (Number.isInteger(baseline[path]) && lines <= baseline[path]) return { level: 'baseline', lines };
  return { level: 'error', lines };
}

export function validateCommit(message) {
  const header = message.split(/\r?\n/u)[0];
  const errors = [];
  const match = HEADER.exec(header);
  if (!match) errors.push('应使用小写英文 type、可选 scope、中文描述的 Conventional Commits');
  if (match && !/\p{Script=Han}/u.test(match[1])) errors.push('描述必须包含实际中文内容');
  if (/[.。]$/u.test(header)) errors.push('提交标题不以句号结尾');
  if ([...header].length > 100) errors.push('提交标题超过 100 字符');
  return errors;
}

export function validateError(record) {
  const errors = [];
  if (!/^MEM-\d{4}$/u.test(record.id ?? '')) errors.push('无效记忆 ID');
  if (typeof record.fingerprint !== 'string' || !record.fingerprint) errors.push('缺少错误指纹');
  if (!['unknown', 'confirmed'].includes(record.causeStatus)) errors.push('缺少根因确认状态');
  const events = Array.isArray(record.events) ? record.events : [];
  const evidence = events.map(event => `${event.date}:${event.evidence}`);
  if (events.some(event => !event.date || !event.evidence)) errors.push('事件缺少日期或证据');
  if (new Set(evidence).size !== evidence.length) errors.push('同一事件不能重复计数');
  if (!Number.isInteger(record.occurrences) || record.occurrences !== events.length) errors.push('次数与事件不一致');
  if (
    record.occurrences >= 3 &&
    (!/^errors\/MEM-\d{4}\.md$/u.test(record.path ?? '') ||
      !['investigating', 'mitigated', 'resolved', 'obsolete'].includes(record.status))
  ) {
    errors.push('第三次必须有详细记忆和防复发状态');
  }
  return errors;
}
