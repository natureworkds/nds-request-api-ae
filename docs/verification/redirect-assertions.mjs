// R3-3 verification v1.0, 2026-11-05. Snapshot/probe assertions, not an AE SDK test.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [browserFile, nodeFile] = process.argv.slice(2);
const browser = JSON.parse(
  await readFile(browserFile || new URL('./redirect-browser-probe-20261105.json', import.meta.url), 'utf8')
);
const node = JSON.parse(
  await readFile(nodeFile || new URL('./redirect-node-probe-20261105.json', import.meta.url), 'utf8')
);
assert.equal(browser.results.length, 22);
assert.equal(node.results.length, 17);

for (const row of browser.results) {
  if (row.id.startsWith('manual-') && !row.id.includes('no-cors')) {
    assert.equal(row.observed.type, 'opaqueredirect', row.id);
    assert.equal(row.observed.status, 0, row.id);
    assert.equal(row.observed.locationVisible, false, row.id);
    assert.equal(row.hops.length, 1, row.id);
  }
  if (row.id.startsWith('ky-guard')) {
    assert.equal(row.observed.code, 'API_REDIRECT_BLOCKED', row.id);
    assert.equal(row.hops.length, 1, row.id);
  }
}
const find = id => browser.results.find(row => row.id === id);
const follow = find('follow-cross-307');
assert.equal(follow.hops.length, 2);
assert.equal(follow.hops[1].apiKey, true);
assert.equal(follow.hops[1].bearer, false);
assert.equal(follow.hops[1].bodyMatches, true);
assert.equal(follow.hops[1].cookie, true);
assert.equal(find('error-cross-307').observed.name, 'TypeError');
assert.equal(find('error-cross-307').hops.length, 1);
assert.equal(find('manual-cross-simple-no-cors').observed.name, 'TypeError');
assert.equal(find('manual-cross-simple-no-cors').hops.length, 1);
assert.equal(find('manual-cross-initial-no-cors').hops.length, 0);
assert.equal(find('ky-unguarded-manual').observed.name, 'HTTPError');
assert.equal(find('ky-unguarded-manual').observed.status, 0);
assert.equal(find('normal-200').observed.status, 200);
assert.equal(find('normal-200').observed.data.fixture, 'response-only');

const failures = {
  'deny-301': 'REDIRECT_BLOCKED',
  'deny-302': 'REDIRECT_BLOCKED',
  'deny-303': 'REDIRECT_BLOCKED',
  'deny-307': 'REDIRECT_BLOCKED',
  'deny-308': 'REDIRECT_BLOCKED',
  'cross-denied': 'CROSS_ORIGIN_BLOCKED',
  'return-chain-denied': 'CROSS_ORIGIN_BLOCKED',
  'userinfo-denied': 'USERINFO_BLOCKED',
  'scheme-denied': 'SCHEME_BLOCKED',
  'hop-limit': 'HOPS_EXCEEDED',
  loop: 'LOOP_BLOCKED'
};
for (const [id, code] of Object.entries(failures)) {
  const row = node.results.find(item => item.id === id);
  assert.equal(row.result.ok, false, id);
  assert.equal(row.result.code, code, id);
  assert.deepEqual(
    row.requests.map(item => item.server),
    id === 'hop-limit' ? ['a', 'a'] : ['a'],
    id
  );
}
const successful = node.results.find(row => row.id === 'same-ok');
assert.equal(successful.result.ok, true);
assert.deepEqual(
  successful.requests.map(row => row.server),
  ['a', 'a']
);
assert.equal(
  successful.requests.every(row => row.bearer && row.apiKey),
  true
);
const foreign = node.results.find(row => row.id === 'foreign-ref-does-not-rebind-credentials');
assert.equal(foreign.result.ok, true);
assert.deepEqual(
  foreign.requests.map(row => row.server),
  ['b', 'b']
);
assert.equal(
  foreign.requests.every(row => !row.bearer && !row.apiKey),
  true
);
const ref = node.results.find(row => row.id === 'relative-ref-final-url');
assert.equal(ref.base, '/canonical/spec.json');
assert.equal(ref.ref, '/canonical/models.json');
assert.equal(ref.requests.at(-1).path, ref.ref);
for (const [id, code] of [
  ['https-downgrade', 'DOWNGRADE_BLOCKED'],
  ['protocol-relative-cross', 'CROSS_ORIGIN_BLOCKED'],
  ['port-change', 'CROSS_ORIGIN_BLOCKED']
]) {
  const row = node.results.find(item => item.id === id);
  assert.equal(row.code, code);
  assert.match(row.classification, /no TLS network fixture/);
}
console.log(
  JSON.stringify({
    chrome: browser.browser,
    node: node.node,
    browserCases: browser.results.length,
    nodeCases: node.results.length,
    assertions: 'passed',
    scope: 'protocol and scratch policy probe only; not new AE/templ acceptance'
  })
);
