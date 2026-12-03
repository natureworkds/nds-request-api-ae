import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeNativeEtw } from '../scripts/analyze-native-etw-v3.mjs';

const tuple = { LocalAddressIp: '127.0.0.1', LocalAddressPort: 50465,
  RemoteAddressIp: '127.0.0.1', RemoteAddressPort: 9562, TcbHash: 'reused' };
const row = (name, relativeMs, fields = {}, pid = 10) =>
  ({ name, relativeMs, fields, pid, time: String(relativeMs) });
const request = row('TcpRequestConnect', 100, tuple);
const failure = row('TcpConnectTcbFailure', 1100, { ...tuple, Status: 0xc00000b5 });

test('correlates only the latest kernel-object lifetime and matching process', () => {
  const trace = { events: [row('TcpRequestConnect', 1, { ...tuple, LocalAddressPort: 60000 }),
    row('TcpDisconnectTcbRtoTimeout', 5, tuple), request,
    row('TcpDisconnectTcbRtoTimeout', 1099, tuple, 99),
    row('TcpDisconnectTcbRtoTimeout', 1099, tuple), failure] };
  const [connection] = analyzeNativeEtw(trace, 20).connections;
  assert.equal(connection.elapsedMs, 1000);
  assert.equal(connection.tcp.filter(event => event.name === 'TcpDisconnectTcbRtoTimeout').length, 1);
});

test('does not infer a connection from a reused object with changed tuple', () => {
  const [connection] = analyzeNativeEtw({ events: [request,
    row('TcpRequestConnect', 101, { ...tuple, LocalAddressPort: 60000 }), failure] }, 20).connections;
  assert.equal(connection.correlated, false);
});

test('filters background failures and unrelated or undecoded drops', () => {
  const drop = { LocalSockAddrIp: '127.0.0.1', RemoteSockAddrIp: '127.0.0.1',
    LocalSockAddrPort: 9562, RemoteSockAddrPort: 50465, Reason: 28 };
  const trace = { events: [request, row('TcpipTransportPacketDrops', 101, drop, 20),
    row('TcpipTransportPacketDrops', 102, { ...drop, RemoteSockAddrPort: 60000 }, 20),
    row('TcpipTransportPacketDrops', 103, { Reason: 28 }, 20), failure,
    row('TcpConnectTcbFailure', 1100, { ...tuple, RemoteAddressIp: 'other', Status: 0xc00000b5 })] };
  const result = analyzeNativeEtw(trace, 20);
  assert.equal(result.connections.length, 1);
  assert.equal(result.connections[0].drops.length, 1);
  assert.equal(result.collector.tailDrained, false);
});

test('does not correlate an earlier AFD endpoint lifetime to a new TCP attempt', () => {
  const trace = { events: [row('AfdConnectWithAddress/Bound', 1,
    { EndpointHash: 'endpoint', AddressIp: '127.0.0.1', AddressPort: 9562 }), request,
    failure, row('AfdConnect/Connected', 1100.1, { Status: 0xc00000b5, EndpointHash: 'endpoint' })] };
  assert.equal(analyzeNativeEtw(trace, 20).connections[0].afd[0].boundMatches, false);
});

test('matches the current AFD bound address before the TCP request', () => {
  const trace = { events: [row('AfdConnectWithAddress/Bound', 99.9,
    { EndpointHash: 'endpoint', AddressIp: '127.0.0.1', AddressPort: 9562 }), request,
    failure, row('AfdConnect/Connected', 1100.1, { Status: 0xc00000b5, EndpointHash: 'endpoint' })] };
  assert.equal(analyzeNativeEtw(trace, 20).connections[0].afd[0].boundMatches, true);
});
