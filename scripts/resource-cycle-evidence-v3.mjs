import assert from 'node:assert/strict';

// Frozen protocol-sample expectations; these do not emulate SDK accounting.
export function assertCoreCycle({ result, network: n }) {
  assert.deepEqual(result.total, {
    origins: 5,
    attemptsPerOrigin: 110,
    attempted: 550,
    acceptedAtOnce: 512,
    rejectedInitially: 38,
    cancelledInitiallyAccepted: 512,
    oneReleasedSlotReused: true,
    secondExcessRejected: true,
    originReuse: 5,
    instanceIsolation: true
  });
  const r = result.recovery;
  assert.deepEqual(r.capacity, {
    defaultLimit: 8,
    refreshStarts: 9,
    hostCallbackPeak: 8,
    cancelledWaiters: 8,
    expiredStillRunning: 8,
    overCapacityRejectedBeforeAndAfterTimeout: true,
    oneActualSettlementEnabledReuse: true,
    completed: 9,
    publications: 1
  });
  assert.deepEqual(r.singleFlight, { waiters: 2, refreshes: 1, oneCancelledOneReplayed: true });
  assert.deepEqual(r.contexts, {
    defaultLimit: 64,
    failedRecords: 64,
    rejected65th: true,
    stickyFailurePreserved: true,
    explicitInvalidationEnabledReuse: true,
    refreshes: 65,
    listenersAfterDestroy: 0
  });
  assert.deepEqual(r.destroy, {
    runningAfterDestroy: 1,
    completedAfterLateSettlement: 1,
    latePublicationPrevented: true,
    listenersAfterDestroy: 0
  });
  assert.equal(n.activeHttp + n.activeSse + n.activeWs + n.upgrades, 0);
  const rows = n.requests,
    holds = rows.filter(r => r.path.endsWith('/hold'));
  assert.ok(holds.length >= 1 && holds.length <= 41);
  assert.equal(rows.length, holds.length + 88);
  assert.equal(rows.filter(r => r.path.endsWith('/echo')).length, 7);
  const denied = rows.filter(r => r.path === '/recovery/denied');
  assert.equal(denied.filter(r => r.credential === 'fresh').length, 2);
  for (const [scenario, count] of Object.entries({
    capacity: 8,
    'reused-work': 2,
    'single-flight-a': 1,
    'single-flight-b': 2,
    'context-record': 67,
    'destroy-work': 1
  }))
    assert.equal(denied.filter(r => r.scenario === scenario).length, count);
  assert.ok(
    !rows.some(
      r => ['blocked-before-timeout', 'blocked-after-timeout'].includes(r.scenario) || r.batch === 'must-not-arrive'
    )
  );
}

export function assertStreamCycle({ result, network: n }, index) {
  assert.deepEqual(result.budget, {
    defaultInstanceBytes: 33554432,
    explicitConsumerBytes: 67108864,
    queuedFrames: 128,
    frameBytes: 262144,
    atLimitOpen: true,
    excessBytesRejected: 262144,
    affectedHandleClosed: true,
    sameInstancePeerAlive: true,
    otherInstanceAlive: true,
    capacityReused: true
  });
  const s = result.stall;
  assert.equal(s.configuredOverride, false);
  assert.equal(s.defaultLimitMs, 30000);
  assert.ok(s.elapsedMs >= 29900 && s.elapsedMs <= 40000);
  assert.ok(s.checkpoints.some(r => r.elapsedMs >= 29000 && r.blocked === 'open'));
  assert.ok(s.checkpoints.every(r => r.idle === 'open'));
  assert.ok(s.blockedClosed && s.idleStayedOpenAndDelivered && s.gapPossible);
  assert.equal(s.sourceId, 'sample');
  assert.equal(s.operation, 'events');
  assert.equal(n.requests.length, 6);
  assert.equal(n.requests.filter(r => r.path === '/runtime/ticket').length, 4);
  assert.equal(n.requests.filter(r => r.path === '/runtime/events').length, 2);
  assert.equal(n.upgrades, (index + 1) * 4);
  assert.equal(n.pressure.sentFrames, (index + 1) * 130);
  assert.equal(n.pressure.sseEmissions, (index + 1) * 2);
  assert.equal(n.activeHttp + n.activeSse + n.activeWs, 0);
}
