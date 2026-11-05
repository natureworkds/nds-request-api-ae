import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
// Standalone policy probe; does not import or implement the AE SDK.
const [originsFile, outputFile] = process.argv.slice(2);
if (!originsFile || !outputFile) throw new Error('Usage: node redirect-node-probe.mjs <origins.json> <result.json>');
const { a, b } = JSON.parse(await readFile(originsFile, 'utf8'));
const rows = [];
const headers = { Authorization: 'Bearer fixture-only', 'X-API-Key': 'fixture-key-only' };
const statuses = new Set([301, 302, 303, 307, 308]);
class PolicyError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
const fail = code => {
  throw new PolicyError(code);
};
function validate(value, base, root) {
  const u = new URL(value, base);
  u.hash = '';
  if (!['http:', 'https:'].includes(u.protocol)) fail('SCHEME_BLOCKED');
  if (u.username || u.password) fail('USERINFO_BLOCKED');
  if (root.protocol === 'https:' && u.protocol !== 'https:') fail('DOWNGRADE_BLOCKED');
  if (u.origin !== root.origin) fail('CROSS_ORIGIN_BLOCKED');
  return u;
}
// Standalone architecture probe, not AE SDK code. Only a same-origin redirect grant exists.
async function readDocument(start, { mode = 'deny', maxHops = 3, timeout = 2000, credentialOrigin = a } = {}) {
  const root = new URL(start);
  const seen = new Set();
  let u = validate(root.href, root, root),
    hops = 0;
  const signal = AbortSignal.timeout(timeout);
  while (true) {
    if (seen.has(u.href)) fail('LOOP_BLOCKED');
    seen.add(u.href);
    const r = await fetch(u, { headers: u.origin === credentialOrigin ? headers : {}, redirect: 'manual', signal });
    if (!statuses.has(r.status)) {
      if (!r.ok) fail('SOURCE_HTTP_FAILED');
      return { url: u.href, body: await r.json(), hops };
    }
    const location = r.headers.get('location');
    if (r.body) void r.body.cancel().catch(() => {});
    if (mode === 'deny') fail('REDIRECT_BLOCKED');
    if (!location) fail('LOCATION_MISSING');
    if (hops >= maxHops) fail('HOPS_EXCEEDED');
    u = validate(location, u, root);
    hops++;
  }
}
function redir(source, target, id, status = 307) {
  return source + '/redirect?case=' + id + '&status=' + status + '&to=' + encodeURIComponent(target);
}
async function test(id, url, options, expected, expectedServers) {
  await fetch(a + '/__reset');
  let result;
  try {
    const r = await readDocument(url, options);
    result = { ok: true, url: r.url, hops: r.hops };
  } catch (e) {
    result = { ok: false, code: e.code || e.name };
  }
  const logs = (await (await fetch(a + '/__logs')).json()).filter(x => x.caseId === id);
  assert.equal(result.ok ? 'ok' : result.code, expected, id);
  assert.deepEqual(
    logs.map(x => x.server),
    expectedServers,
    id + ' targets'
  );
  rows.push({ id, result, requests: logs });
}
for (const status of statuses) {
  const id = 'deny-' + status;
  await test(id, redir(a, b + '/sink?case=' + id, id, status), {}, 'REDIRECT_BLOCKED', ['a']);
}
await test('same-ok', redir(a, a + '/docs/spec.json?case=same-ok', 'same-ok'), { mode: 'same-origin' }, 'ok', [
  'a',
  'a'
]);
await test(
  'cross-denied',
  redir(a, b + '/sink?case=cross-denied', 'cross-denied'),
  { mode: 'same-origin' },
  'CROSS_ORIGIN_BLOCKED',
  ['a']
);
await test(
  'return-chain-denied',
  redir(a, redir(b, a + '/sink?case=return-chain-denied', 'return-chain-denied'), 'return-chain-denied'),
  { mode: 'same-origin' },
  'CROSS_ORIGIN_BLOCKED',
  ['a']
);
await test(
  'userinfo-denied',
  redir(a, a.replace('http://', 'http://user:pass@') + '/sink?case=userinfo-denied', 'userinfo-denied'),
  { mode: 'same-origin' },
  'USERINFO_BLOCKED',
  ['a']
);
await test(
  'scheme-denied',
  redir(a, 'file:///tmp/fixture-only', 'scheme-denied'),
  { mode: 'same-origin' },
  'SCHEME_BLOCKED',
  ['a']
);
const chain = id => redir(a, redir(a, a + '/docs/spec.json?case=' + id, id), id);
await test('hop-limit', chain('hop-limit'), { mode: 'same-origin', maxHops: 1 }, 'HOPS_EXCEEDED', ['a', 'a']);
await test('loop', redir(a, '#', 'loop'), { mode: 'same-origin' }, 'LOOP_BLOCKED', ['a']);
await test(
  'foreign-ref-does-not-rebind-credentials',
  redir(
    b,
    b + '/docs/spec.json?case=foreign-ref-does-not-rebind-credentials',
    'foreign-ref-does-not-rebind-credentials'
  ),
  { mode: 'same-origin', credentialOrigin: a },
  'ok',
  ['b', 'b']
);
const foreign = rows.at(-1);
assert.equal(
  foreign.requests.every(x => !x.apiKey && !x.bearer),
  true
);
await fetch(a + '/__reset');
const start = redir(a, a + '/canonical/spec.json', 'ref-base');
const doc = await readDocument(start, { mode: 'same-origin' });
const ref = new URL(doc.body.componentRef, doc.url);
assert.equal(ref.pathname, '/canonical/models.json');
await readDocument(ref.href, { mode: 'same-origin' });
rows.push({
  id: 'relative-ref-final-url',
  base: new URL(doc.url).pathname,
  ref: ref.pathname,
  requests: await (await fetch(a + '/__logs')).json()
});
for (const [id, value, base, root, expected] of [
  [
    'https-downgrade',
    'http://docs.example.test/spec.json',
    'https://docs.example.test/start',
    'https://docs.example.test/start',
    'DOWNGRADE_BLOCKED'
  ],
  [
    'protocol-relative-cross',
    '//other.example.test/spec.json',
    'https://docs.example.test/start',
    'https://docs.example.test/start',
    'CROSS_ORIGIN_BLOCKED'
  ],
  [
    'port-change',
    'https://docs.example.test:8443/spec.json',
    'https://docs.example.test/start',
    'https://docs.example.test/start',
    'CROSS_ORIGIN_BLOCKED'
  ]
]) {
  assert.throws(
    () => validate(value, new URL(base), new URL(root)),
    e => e.code === expected
  );
  rows.push({ id, classification: 'pure URL validation only; no TLS network fixture', code: expected });
}
const out = { node: process.version, scope: 'scratch policy probe; not SDK acceptance', results: rows };
await writeFile(outputFile, JSON.stringify(out, null, 2));
console.log(
  JSON.stringify({ node: out.node, cases: rows.length, allAssertionsPassed: true, ids: rows.map(x => x.id) })
);
