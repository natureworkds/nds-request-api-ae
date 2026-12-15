import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNativeLogLines, assessNativeLogQuality } from '../../scripts/verification/browser/native-log-quality-v3.mjs';
const marker = '11111111-2222-4333-8444-555555555555';
const control = { marker, status: 404, responseId: 'control-1', path: '/data/b.json' };
const identity = '[pageProxyID=7, webPageID=8, frameID=9999999999999999999, resourceID=10]';
const event = (message, processID = 492) => ({
  eventType: 'logEvent',
  processID,
  bootUUID: 'private-boot',
  eventMessage: message
});
const response = event(
  identity +
    ' NetworkResourceLoader::didReceiveResponse: (httpStatusCode=404, MIMEType=application/x-nds-' +
    marker +
    ')'
);
const archived = [
  response,
  event(identity + ' NetworkResourceLoader::startNetworkLoad: description=Task <private-session>.<20>'),
  event('Task <private-session>.<20> created [C30]')
];
const assess = (overrides = {}) =>
  assessNativeLogQuality({
    streamExit: 0,
    liveRows: [],
    archiveRows: archived,
    controls: [control],
    processID: 492,
    ...overrides
  });

test('过滤说明与完成计数不算日志；不完整记录失败关闭', () => {
  const text =
    'Filtering the log data using "marker"\r\n\n' + JSON.stringify(response) + '\n{"count":1,"finished":1}\n';
  assert.deepEqual(parseNativeLogLines(text), [response]);
  assert.deepEqual(parseNativeLogLines('{"count":0,"finished":true}\n'), []);
  assert.throws(() => parseNativeLogLines(text + '{"eventType":'), /line 5/);
  assert.throws(() => parseNativeLogLines('{"error":"failed"}'), /Unsupported/);
});
test('本进程标记、Safari主进程事件及错误PID的MIME不能替代Networking阳性', () => {
  const result = assess({ liveRows: [event('NDS_LOG_control', 100), { ...response, processID: 486 }] });
  assert.equal(result.status, 'archive-positive-live-incomplete');
  assert.equal(result.liveEvents, 2);
  assert.equal(result.targetProcessLiveEvents, 0);
  assert.equal(result.archiveTaskBound, 1);
  assert.equal(result.liveObserved, 0);
  assert.equal(result.targetAbsenceProven, false);
});
test('标记在查询文字/URL中不算响应；同标记的状态冲突不算阳性', () => {
  assert.equal(assess({ liveRows: [event('MIMEType=application/x-nds-' + marker)] }).liveObserved, 0);
  const wrong = {
    ...response,
    eventMessage: response.eventMessage.replace('httpStatusCode=404', 'httpStatusCode=200')
  };
  assert.equal(assess({ liveRows: [response, wrong] }).liveObserved, 0);
});
test('实时MIME可观察不等于原生身份完整，归档的Page/Frame/Task单列且脱敏', () => {
  const result = assess({ liveRows: [{ ...response, bootUUID: '' }] });
  assert.equal(result.status, 'live-controls-observed');
  assert.equal(result.liveObserved, 1);
  assert.equal(result.archiveControls[0].owners[0].frameID, '9999999999999999999');
  assert.equal(result.archiveTaskBound, 1);
  assert.equal(result.targetAbsenceProven, false);
  assert.doesNotMatch(JSON.stringify(result), /private-boot|private-session|eventMessage/);
});
test('部分控制可见、非零退出、空控制及重复控制不能通过全组校准', () => {
  const second = { ...control, marker: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', responseId: 'control-2' };
  assert.equal(assess({ controls: [control, second], liveRows: [response] }).status, 'unverified');
  assert.equal(assess({ streamExit: 64, liveRows: [response] }).status, 'stream-failed');
  assert.throws(() => assess({ controls: [] }), /Nonempty/);
  assert.throws(() => assess({ controls: [control, control] }), /Distinct/);
});
