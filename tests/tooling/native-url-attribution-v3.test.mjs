import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeNativeUrlAttribution } from '../../scripts/verification/browser/native-url-attribution-v3.mjs';
const target = '/assets/index-DVXiga1L.js';
function fixture() {
  const paths = [target, '/assets/other.js', target, '/control.json', target];
  const requests = paths.map((path, i) => ({ path, utc: new Date(Date.UTC(2026, 11, 6, 1, 0, i)).toISOString() }));
  const rows = paths.map((path, i) => ({
    timestamp: requests[i].utc.replace('T', ' ').replace('Z', '+0000'),
    eventMessage: `[C${i + 10} example:9560 quic, main document url hash: dddd, url hash: ${path === target ? 'aaaa' : i === 1 ? 'bbbb' : 'cccc'}, pid: 486] start`
  }));
  const old = [
    {
      timestamp: requests[0].utc,
      eventMessage: '[C1 example:9560 quic, main document url hash: dddd, url hash: aaaa, pid: 486] start'
    },
    { eventMessage: 'Task <test-session>.<2514> created [C1]' },
    {
      timestamp: requests[0].utc,
      eventMessage:
        'nw_protocol_http1_connect [C1:9] transaction summary {request_method="GET", response_status=404, inbound_body_bytes=15}'
    }
  ];
  return { requests, rows, old };
}
test('URL字段与main document字段独立，正反校准只支持传输候选，不能认定上层对象', () => {
  const { requests, rows, old } = fixture();
  const r = analyzeNativeUrlAttribution(old, rows, { requests });
  assert.equal(r.validCalibration, true);
  assert.equal(r.candidates[0].calibratedTargetUrlHashMatches, true);
  assert.equal(r.candidates[0].task, '2514');
  assert.equal(r.candidates[0].normalLoaderReference, false);
  assert.equal(r.exactResponseIdBridge, false);
  assert.equal(r.upperLevelPageFrameOrSpeculativeObject, 'unverified');
  assert.doesNotMatch(JSON.stringify(r), /aaaa|bbbb|cccc|dddd|test-session/);
});
test('散列碰撞或主文档字段误选被不同URL控制拒绝', () => {
  const { requests, rows, old } = fixture();
  for (const row of rows) row.eventMessage = row.eventMessage.replace(/url hash: (?:bbbb|cccc)/u, 'url hash: aaaa');
  const r = analyzeNativeUrlAttribution(old, rows, { requests });
  assert.equal(r.validCalibration, false);
  assert.equal(r.candidates[0].calibratedTargetUrlHashMatches, false);
});
test('歧义、缺失和无效时间戳不可补造对应关系', () => {
  const { requests, rows, old } = fixture();
  rows[0].timestamp = 'invalid';
  rows.push({ ...rows[1], eventMessage: rows[1].eventMessage.replace('C11', 'C99') });
  const r = analyzeNativeUrlAttribution(old, rows, { requests });
  assert.equal(r.validCalibration, false);
  assert.equal(r.calibration[0].matched, false);
  assert.equal(r.calibration[1].matched, false);
});

test('没有目标URL时不能把空集合的every误当成匹配', () => {
  const { requests, rows, old } = fixture();
  for (const request of requests) if (request.path === target) request.path = '/other-target.js';
  const result = analyzeNativeUrlAttribution(old, rows, { requests });
  assert.equal(result.validCalibration, false);
  assert.equal(result.candidates[0].calibratedTargetUrlHashMatches, false);
});
