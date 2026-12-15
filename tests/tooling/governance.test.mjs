import assert from 'node:assert/strict';
import test from 'node:test';
import { countLines, inspectSize, validateCommit, validateError } from '../../scripts/governance/policy.mjs';

test('行数边界：300/301 提示，500/501 阻断', () => {
  const code = n => Array.from({ length: n }, () => 'const n = 1;').join('\n');
  assert.equal(inspectSize('src/a.ts', code(300)).level, 'ok');
  assert.equal(inspectSize('src/a.ts', code(301)).level, 'warning');
  assert.equal(inspectSize('src/a.ts', code(500)).level, 'warning');
  assert.equal(inspectSize('src/a.ts', code(501)).level, 'error');
});

test('空行不计、注释计入，CRLF 和末尾换行不改变统计', () => {
  assert.equal(countLines('a\r\n\r\n// 原因\r\n'), 2);
  assert.equal(countLines('a\n\n// 原因\n'), 2);
});

test('Vue 整文件计数；历史超限基线不得增长', () => {
  const vue = '<template>\n<div />\n</template>\n<script setup>\nconst x = 1;\n</script>';
  assert.equal(countLines(vue), 6);
  assert.equal(inspectSize('src/a.vue', Array(600).fill('x').join('\n'), { 'src/a.vue': 600 }).level, 'baseline');
  assert.equal(inspectSize('src/a.vue', Array(601).fill('x').join('\n'), { 'src/a.vue': 600 }).level, 'error');
  assert.equal(inspectSize('src/b.vue', Array(501).fill('x').join('\n'), { 'src/a.vue': 600 }).level, 'error');
});

test('提交格式：中文描述、中英混排和真实 breaking 标识', () => {
  for (const subject of ['fix(request): 修复 HTTP 取消异常', 'feat(ui)!: 调整主题契约', 'docs: 补充运行步骤']) {
    assert.deepEqual(validateCommit(subject), []);
  }
  for (const subject of ['fix: English only', 'FIX(ui): 修复问题', 'feat: ', '更新说明', 'fix: 修复问题。']) {
    assert.ok(validateCommit(subject).length, subject);
  }
  assert.ok(validateCommit(`feat: ${'中'.repeat(101)}`).length);
});

test('错误事件按独立证据去重，第三次要求详细记录和防复发状态', () => {
  const record = {
    id: 'MEM-0001',
    fingerprint: 'a',
    causeStatus: 'unknown',
    status: 'investigating',
    occurrences: 2,
    events: [
      { date: '2026-10-15', evidence: 'a' },
      { date: '2026-10-15', evidence: 'b' }
    ]
  };
  assert.deepEqual(validateError(record), []);
  assert.ok(validateError({ ...record, occurrences: 3 }).length);
  assert.ok(validateError({ ...record, events: [record.events[0], record.events[0]] }).length);
  assert.deepEqual(
    validateError({
      ...record,
      occurrences: 3,
      path: 'errors/MEM-0001.md',
      status: 'mitigated',
      events: [...record.events, { date: '2026-10-15', evidence: 'c' }]
    }),
    []
  );
});
