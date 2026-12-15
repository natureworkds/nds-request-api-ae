import assert from 'node:assert/strict';

export function verifyCycles(data, timing = false) {
  assert.equal(data.cycles.length, 5);
  for (const [index, cycle] of data.cycles.entries()) {
    assert.equal(cycle.cycle, index);
    assert.equal(cycle.result.run, index + 1);
    const { quota, consumers, ws, sse, send, cross } = cycle.result;
    assert.deepEqual(quota, {
      limit: 16,
      occupied: { sse: 2, ws: 14 },
      rejected17thBeforeTicket: true,
      reused: { sse: 1, ws: 15 }
    });
    assert.deepEqual(consumers, {
      perConnection: 16,
      instanceTotal: 64,
      localAndInstanceRejected: true,
      oneReleasedRegistrationReused: true
    });
    assert.deepEqual(ws.slowConsumers, [
      { kind: 'messages', limit: 128, unit: 'messages', healthyContinued: true },
      { kind: 'bytes', limit: 1048576, unit: 'bytes', healthyContinued: true }
    ]);
    assert.equal(ws.receiveMessageLimit, 262144);
    assert.equal(ws.oversizedReceiveClosed, true);
    assert.deepEqual(sse, {
      lineLimit: 65536,
      messageLimit: 262144,
      atLimitDataPreserved: true,
      overLimitRejected: true,
      comments: 10000,
      explicitStallMs: 150,
      stalledClosedWithoutReconnect: true
    });
    assert.equal(send.messageLimit, 262144);
    assert.equal(send.sendLimit, 1048576);
    assert.equal(send.accepted + send.refused, 24);
    assert.ok(send.accepted > 0 && send.refused > 0);
    assert.ok(send.bufferedAfterBurst > 0 && send.bufferedAfterBurst <= 1048576);
    assert.equal(send.serverBinaryFrames, send.accepted);
    assert.ok(send.oversizeNotSent && send.reusedAfterDrain);
    assert.deepEqual(cross, {
      refreshes: 1,
      http: 2,
      sse: 2,
      tickets: 4,
      independentWsConnections: 2,
      generatedHttpAndSseRecovered: true
    });
    if (timing) {
      assert.ok(cycle.timing.beforeClear > 0);
      assert.equal(cycle.timing.afterClear, 0);
    }
    assert.ok(cycle.heap.usedSize > 0);
  }
}
