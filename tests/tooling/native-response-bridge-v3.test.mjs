import test from 'node:test';
import assert from 'node:assert/strict';
import { bridgeNativeResponses } from '../../scripts/verification/browser/native-response-bridge-v3.mjs';
const marker = '11111111-2222-4333-8444-555555555555';
const identity = '[pageProxyID=7, webPageID=8, frameID=9999999999999999999, resourceID=10]';
const response = { path: '/data/a.json', marker, status: 404, responseId: marker + '-1' };
const row = message => ({ processID: 492, bootUUID: 'boot-one', eventMessage: message });
const received = row(
  identity +
    ' NetworkResourceLoader::didReceiveResponse: (httpStatusCode=404, MIMEType=application/x-nds-' +
    marker +
    ', expectedContentLength=-1)'
);
test('响应唯一MIME直接绑定Page/Frame，再以相同原生身份连接完整Task', () => {
  const rows = [
    received,
    row(identity + ' NetworkResourceLoader::startNetworkLoad: description=Task <session>.<20>'),
    row('Task <session>.<20> created [C30]')
  ];
  const result = bridgeNativeResponses(rows, [response])[0];
  assert.equal(result.status, 'bound');
  assert.equal(result.owners[0].frameID, '9999999999999999999');
  assert.deepEqual(result.owners[0].tasks, [{ task: '20', connections: ['C30'] }]);
  assert.equal(result.historicalBackfill, false);
  assert.doesNotMatch(JSON.stringify(result), /boot-one|<session>/);
});
test('旧响应缺标记不能用时序或URL猜测归属，标记不在MIME字段也不能匹配', () => {
  assert.equal(bridgeNativeResponses([received], [{ path: '/data/a.json', status: 404 }])[0].status, 'not-marked');
  const fake = row(
    identity + ' NetworkResourceLoader::didReceiveResponse: (httpStatusCode=404, MIMEType=text/plain) URL=' + marker
  );
  assert.equal(bridgeNativeResponses([fake], [response])[0].status, 'missing');
});
test('相同标记多个frame保持歧义，同owner重复日志去重，状态不符拒绝', () => {
  const other = { ...received, eventMessage: received.eventMessage.replace('resourceID=10', 'resourceID=11') };
  assert.equal(bridgeNativeResponses([received, other], [response])[0].status, 'ambiguous');
  assert.equal(bridgeNativeResponses([received, received], [response])[0].status, 'bound');
  assert.equal(bridgeNativeResponses([received], [{ ...response, status: 200 }])[0].status, 'mismatch');
  const wrongStatus = {
    ...received,
    eventMessage: received.eventMessage.replace('httpStatusCode=404', 'httpStatusCode=200')
  };
  assert.equal(bridgeNativeResponses([received, wrongStatus], [response])[0].status, 'mismatch');
});
test('不同进程或boot的相同资源编号不能提供Task连接', () => {
  const foreign = {
    ...row(identity + ' NetworkResourceLoader::startNetworkLoad: description=Task <session>.<20>'),
    processID: 999
  };
  const foreignBoot = { ...foreign, processID: 492, bootUUID: 'another-boot' };
  const result = bridgeNativeResponses([received, foreign, foreignBoot], [response])[0];
  assert.equal(result.status, 'bound');
  assert.equal(result.owners[0].taskBinding, 'none');
});

test('缺少原生进程或boot来源时不建立精确身份', () => {
  for (const missing of [
    { ...received, processID: undefined },
    { ...received, bootUUID: undefined }
  ]) {
    const result = bridgeNativeResponses([missing], [response])[0];
    assert.equal(result.status, 'mismatch');
    assert.deepEqual(result.owners, []);
  }
});
