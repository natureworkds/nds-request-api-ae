import assert from 'node:assert/strict';
import test from 'node:test';
import { correlateDocumentResponses } from '../../scripts/verification/browser/document-attribution-v3.mjs';

function record(name, ui, documentId, responseId, observedId) {
  const target = '/assets/entry.js';
  return {
    name,
    data: {
      runs: {
        [ui]: {
          documentTrace: { documentId },
          fixtureNetworkAtStop: {
            staticResponses: [
              { path: '/', documentId, originalSha256: 'frozen-root' },
              { path: target, status: ui === 'antd' ? 404 : 200, request: { requestId: responseId } }
            ],
            documentTrace: {
              observations: observedId ? [{ kind: 'resource', path: target, documentId, requestIds: [observedId] }] : []
            }
          }
        }
      }
    }
  };
}
test('旧响应可归属后续阶段的具体iframe，不能由服务器当前stage猜页面', () => {
  const input = [
    record('first', 'antd', 'ant-document', 'earlier404'),
    record('later', 'naive', 'naive-document', 'new200', 'earlier404')
  ];
  const result = correlateDocumentResponses(input, '/assets/entry.js');
  assert.equal(result[0].status, 'attributed');
  assert.equal(result[0].owner.documentId, 'naive-document');
  assert.equal(result[0].owner.parentPath, '/rl30-naive.html');
  assert.equal(result[1].status, 'unattributed');
});
test('同路径不同响应标识不归属，两个文档共享标识保持歧义', () => {
  const first = record('first', 'antd', 'a', 'old', 'other');
  assert.equal(correlateDocumentResponses([first], '/assets/entry.js')[0].status, 'unattributed');
  const second = record('second', 'naive', 'b', 'new', 'old');
  first.data.runs.antd.fixtureNetworkAtStop.documentTrace.observations[0].requestIds = ['old'];
  assert.equal(correlateDocumentResponses([first, second], '/assets/entry.js')[0].status, 'ambiguous');
});

test('历史JS-only不能把CSS记为已观察未匹配，实际CSS响应ID仍须精确对应', () => {
  const first = record('old', 'antd', 'a', 'css404');
  first.observedAssetKinds = ['js'];
  first.data.runs.antd.fixtureNetworkAtStop.staticResponses[1].path = '/assets/theme.css';
  assert.equal(correlateDocumentResponses([first], '/assets/theme.css')[0].status, 'uncovered');
  const second = record('new', 'naive', 'b', 'css200', 'css404');
  second.observedAssetKinds = ['js', 'css'];
  second.data.runs.naive.fixtureNetworkAtStop.staticResponses[1].path = '/assets/theme.css';
  second.data.runs.naive.fixtureNetworkAtStop.documentTrace.observations[0].path = '/assets/theme.css';
  const result = correlateDocumentResponses([first, second], '/assets/theme.css');
  assert.equal(result[0].status, 'attributed');
  assert.equal(result[0].owner.documentId, 'b');
  second.data.runs.naive.fixtureNetworkAtStop.documentTrace.observations[0].requestIds = ['other'];
  assert.equal(correlateDocumentResponses([first, second], '/assets/theme.css')[0].status, 'unattributed');
});
