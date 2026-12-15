import assert from 'node:assert/strict';
import test from 'node:test';
import { alpha13, candidate, matrixCandidateForDirectory, selectMatrixCandidate } from '../../scripts/verification/resources/resource-matrix-candidate-v3.mjs';
import { checkRl30ProductionTree } from '../../scripts/verification/browser/resource-matrix-rl30-v3.mjs';

test('资源矩阵目录与显式版本选择相同冻结候选，保留历史默认', () => {
  for (const minor of [10, 11, 12, 13]) {
    const expected = selectMatrixCandidate('alpha.' + minor);
    assert.equal(matrixCandidateForDirectory('.workbuddy/dev16-alpha' + minor + '-matrix-audit-20261204'), expected);
    assert.equal(expected.version, '3.0.0-alpha.' + minor);
  }
  assert.equal(selectMatrixCandidate('alpha.10'), candidate);
  assert.equal(selectMatrixCandidate().version, '3.0.0-alpha.11');
  assert.equal(alpha13.sha256, '5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea');
});

test('生产树只允许执行器额外的指定探针页，其他新增或改写仍拒绝', () => {
  const expected = [['assets/app.js', 'a'], ['index.html', 'b']];
  const served = [...expected, ['rl30-naive.html', 'probe']];
  assert.equal(checkRl30ProductionTree(expected, served, 'naive'), 'probe');
  assert.throws(() => checkRl30ProductionTree(expected, expected, 'naive'));
  assert.throws(() => checkRl30ProductionTree(expected, [...served, ['extra.html', 'x']], 'naive'));
  assert.throws(() => checkRl30ProductionTree(expected, [['assets/app.js', 'changed'], ...served.slice(1)], 'naive'));
  assert.throws(() => checkRl30ProductionTree(expected, served, 'antd'));
});

test('未知版本及非法目录在读取归档和执行前拒绝，不回退旧包', () => {
  for (const version of ['alpha.14', '3.0.0-alpha.13', '__proto__', ''])
    assert.throws(() => selectMatrixCandidate(version), /Unsupported matrix candidate/);
  for (const directory of ['.workbuddy/dev16-alpha14-matrix-audit', '.workbuddy/dev16-alpha13-matrix-../escape', '.workbuddy/dev16-alpha13-audit', '/tmp/dev16-alpha13-matrix-audit'])
    assert.throws(() => matrixCandidateForDirectory(directory), /Invalid matrix output directory/);
});
