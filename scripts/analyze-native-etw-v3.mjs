import assert from 'node:assert/strict';

const timeoutStatus = 0xc00000b5;
const local = fields => fields.LocalAddressIp === '127.0.0.1' &&
  fields.RemoteAddressIp === '127.0.0.1' && fields.RemoteAddressPort === 9562;

/** Kernel object addresses can be reused. Correlate the latest request lifetime. */
export function analyzeNativeEtw(trace, serverPid) {
  assert.ok(Array.isArray(trace.events));
  const events = [...trace.events].sort((a, b) => a.relativeMs - b.relativeMs);
  const failures = events.filter(row => row.name === 'TcpConnectTcbFailure' &&
    row.fields.Status === timeoutStatus && local(row.fields));
  return {
    collector: {
      lost: trace.lost, discarded: trace.discarded, decodeErrors: trace.decodeErrors,
      stopped: trace.stopped, tailDrained: trace.tailDrained === true,
      failure: trace.failure, retained: events.length
    },
    connections: failures.map(failure => {
      const request = events.findLast(row => row.relativeMs <= failure.relativeMs &&
        row.name === 'TcpRequestConnect' && row.pid === failure.pid &&
        row.fields.TcbHash === failure.fields.TcbHash);
      const sameTuple = request && local(request.fields) &&
        request.fields.LocalAddressPort === failure.fields.LocalAddressPort;
      if (!sameTuple) return { correlated: false, reason: 'Request lifetime unavailable or tuple changed' };
      const between = row => row.relativeMs >= request.relativeMs &&
        row.relativeMs <= failure.relativeMs + 5;
      const tcp = events.filter(row => between(row) && row.pid === failure.pid &&
        row.fields.TcbHash === failure.fields.TcbHash);
      const afd = events.filter(row => row.pid === failure.pid &&
        row.name === 'AfdConnect/Connected' && row.fields.Status === timeoutStatus &&
        Math.abs(row.relativeMs - failure.relativeMs) <= 5).map(row => {
          const bound = events.findLast(before => before.pid === row.pid &&
            before.relativeMs <= row.relativeMs && before.name === 'AfdConnectWithAddress/Bound' &&
            before.fields.EndpointHash === row.fields.EndpointHash);
          const matches = bound && bound.relativeMs >= request.relativeMs - 10 &&
            bound.fields.AddressPort === 9562 && bound.fields.AddressIp === '127.0.0.1';
          return { relativeMs: row.relativeMs, status: row.fields.Status, boundMatches: !!matches };
        });
      const sourcePort = failure.fields.LocalAddressPort;
      const matchesDrop = fields => fields.LocalSockAddrIp === '127.0.0.1' &&
        fields.RemoteSockAddrIp === '127.0.0.1' &&
        ((fields.LocalSockAddrPort === sourcePort && fields.RemoteSockAddrPort === 9562) ||
         (fields.LocalSockAddrPort === 9562 && fields.RemoteSockAddrPort === sourcePort));
      const drops = events.filter(row => between(row) &&
        (row.pid === failure.pid || row.pid === serverPid) &&
        row.name === 'TcpipTransportPacketDrops' && matchesDrop(row.fields));
      return {
        correlated: true, pid: failure.pid, sourcePort, targetPort: 9562,
        requestedAt: request.time, failedAt: failure.time,
        elapsedMs: failure.relativeMs - request.relativeMs, status: timeoutStatus,
        tcp: tcp.map(row => ({ name: row.name, afterRequestMs: row.relativeMs - request.relativeMs,
          status: row.fields.Status, timerType: row.fields.TimerType })),
        afd,
        drops: drops.map(row => ({ pid: row.pid, afterRequestMs: row.relativeMs - request.relativeMs,
          reason: row.fields.Reason, reasonName: row.fields.ReasonName,
          localPort: row.fields.LocalSockAddrPort, remotePort: row.fields.RemoteSockAddrPort }))
      };
    })
  };
}
