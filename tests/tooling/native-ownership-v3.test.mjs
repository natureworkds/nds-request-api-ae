import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeNativeOwnership } from '../../scripts/verification/browser/native-url-attribution-v3.mjs';
const paths = ['/assets/index-DVXiga1L.js', '/assets/index-Dq5UrK7z.js', '/assets/locales-C2fTIFp5.css'];
function fixture() {
  const requests = [...Array.from({ length: 3 }, () => paths).flat(), '/'].map((path, i) => ({
    path,
    utc: new Date(Date.UTC(2026, 11, 6, 1, 0, i)).toISOString()
  }));
  const hash = path => (path === '/' ? 'dddd' : ['aaaa', 'bbbb', 'cccc'][paths.indexOf(path)]);
  const calibration = requests.map((r, i) => ({
    timestamp: r.utc,
    eventMessage: `[C${100 + i} endpoint:9560 quic, main document url hash: eeee, url hash: ${hash(r.path)}, pid: 486] start`
  }));
  const history = [
    {
      timestamp: requests[0].utc,
      eventMessage: '[C1 endpoint:9560 quic, main document url hash: dddd, url hash: cccc, pid: 486] start'
    },
    {
      eventMessage: 'Task <session-one>.<6751> created [C1]',
      activityIdentifier: 0,
      parentActivityIdentifier: 0,
      traceID: 123,
      backtrace: { frames: [{ imageOffset: 1 }] }
    },
    { eventMessage: '[C1:9] transaction summary {request_method="GET", response_status=404, inbound_body_bytes=15}' }
  ];
  return { requests, calibration, history };
}
test('JS/CSS三次正校准和root反校准只产生路径佐证，不用根URL散列填造Page', () => {
  const f = fixture(),
    r = analyzeNativeOwnership(f.history, f.calibration, { requests: f.requests });
  assert.equal(r.validCalibration, true);
  assert.deepEqual(r.candidates[0].corroboratedPaths, [paths[2]]);
  assert.equal(r.candidates[0].mainDocumentRootHashMatches, true);
  assert.deepEqual(r.candidates[0].exactLoaderOwners, []);
  assert.equal(r.candidates[0].upperObject, 'unverified');
  assert.doesNotMatch(JSON.stringify(r), /aaaa|bbbb|cccc|dddd|eeee|session-one/);
});
test('只有完整Task引用可绑定Page/Frame，任务尾号或traceID相同不足以归属', () => {
  const f = fixture();
  f.history.push({
    eventMessage:
      '[pageProxyID=7, webPageID=8, frameID=9, resourceID=10] NetworkResourceLoader::startNetworkLoad: description=Task <session-two>.<6751>',
    traceID: 123
  });
  let r = analyzeNativeOwnership(f.history, f.calibration, { requests: f.requests });
  assert.deepEqual(r.candidates[0].exactLoaderOwners, []);
  f.history.push({
    eventMessage:
      '[pageProxyID=2, webPageID=3, frameID=4, resourceID=5] NetworkResourceLoader::startNetworkLoad: description=Task <session-one>.<6751>'
  });
  r = analyzeNativeOwnership(f.history, f.calibration, { requests: f.requests });
  assert.deepEqual(r.candidates[0].exactLoaderOwners, [
    { pageProxyID: '2', webPageID: '3', frameID: '4', resourceID: '5' }
  ]);
});
test('缺少CSS控制或散列碰撞必须拒绝校准', () => {
  const f = fixture();
  f.calibration[2].eventMessage = f.calibration[2].eventMessage.replace('cccc', 'bbbb');
  const r = analyzeNativeOwnership(f.history, f.calibration, { requests: f.requests });
  assert.equal(r.validCalibration, false);
  assert.deepEqual(r.candidates[0].corroboratedPaths, []);
});

test('父页URL上下文可获散列佐证，但仍不能替代Page/Frame身份', () => {
  const f = fixture();
  for (const [i, path] of ['/home', '/rl30-antd.html', '/rl30-naive.html'].entries()) {
    const utc = new Date(Date.UTC(2026, 11, 6, 1, 0, 10 + i)).toISOString();
    f.requests.push({ path, utc });
    f.calibration.push({
      timestamp: utc,
      eventMessage: `[C${110 + i} endpoint:9560 quic, main document url hash: eeee, url hash: ${['1111', '2222', '3333'][i]}, pid: 486] start`
    });
  }
  f.history[0].eventMessage = f.history[0].eventMessage.replace(
    'main document url hash: dddd',
    'main document url hash: 3333'
  );
  const r = analyzeNativeOwnership(f.history, f.calibration, { requests: f.requests, flags: ['--context-paths'] });
  assert.equal(r.validCalibration, true);
  assert.deepEqual(r.candidates[0].corroboratedMainDocumentPaths, ['/rl30-naive.html']);
  assert.deepEqual(r.candidates[0].exactLoaderOwners, []);
  assert.equal(r.candidates[0].upperObject, 'unverified');
});
