import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createClientTypeFixture } from '../fixtures/cli/comparison/client-types-v3.mjs';
let fixture;
before(async () => {
  fixture = await createClientTypeFixture();
});
after(async () => {
  await fixture?.dispose();
});
const finding = (identity, facet, severity) =>
  fixture.result.facts.filter(
    fact => fact.operationKeys.includes(identity) && fact.facet === facet && fact.severity === severity
  );
test('all known generated ABI entries compare actual G/new G in a common current dependency environment', () => {
  assert.equal(fixture.result.status, 'complete', JSON.stringify(fixture.result.issues));
  assert.equal(fixture.result.sourceStatus.typed, 'complete');
  assert.equal(fixture.result.counts.operations, 16);
  assert.match(fixture.result.dependencySha256, /^[a-f0-9]{64}$/u);
});
test('actual argument tuple checks detect optional-to-required and nested required body properties', () => {
  for (const identity of ['GET /required', 'POST /body'])
    assert.ok(
      finding(identity, 'parameters', 'BREAKING').some(fact => fact.ruleId === 'CLIENT_INPUT_REQUIRED'),
      identity
    );
});
test('fresh object-literal consumers catch deleted optional query parameters even when assignments allow both ways', () => {
  assert.ok(
    finding('GET /literal', 'parameters', 'BREAKING').some(fact => fact.reasonCode === 'OLD_INPUT_LITERAL_REJECTED')
  );
});
test('compatible input widening and output narrowing remain distinct from public DTO construction', () => {
  assert.ok(finding('GET /wider-input', 'parameters', 'INFO').length);
  assert.ok(finding('GET /narrow', 'default-data', 'INFO').length);
  assert.ok(fixture.result.facts.some(fact => fact.facet === 'public-type' && fact.severity === 'BREAKING'));
});
test('default data, raw body and complete status-correlated responses all detect widening', () => {
  for (const facet of ['default-data', 'raw-body', 'full-response'])
    assert.ok(finding('GET /wide', facet, 'BREAKING').length, facet);
  assert.ok(finding('GET /status', 'full-response', 'BREAKING').length);
  assert.ok(finding('GET /correlation', 'full-response', 'BREAKING').length);
  assert.equal(
    fixture.result.facts.filter(
      fact => fact.operationKeys.includes('GET /correlation') && fact.facet === 'default-data'
    ).length,
    0
  );
});
test('typed output consumers catch optional and nested field withdrawal, including actual generated model usage', () => {
  for (const identity of ['GET /optional', 'GET /nested'])
    assert.ok(
      finding(identity, 'default-data', 'BREAKING').some(fact => fact.reasonCode === 'PUBLIC_PROPERTY_READ_REJECTED'),
      identity
    );
});
test('typed error bodies and predicate status domains are compared separately from success results', () => {
  assert.ok(
    finding('GET /errors', 'error-model', 'BREAKING').some(fact => fact.reasonCode === 'PUBLIC_PROPERTY_READ_REJECTED')
  );
  assert.ok(
    finding('GET /guard', 'error-model', 'BREAKING').some(fact => fact.reasonCode === 'ERROR_GUARD_STATUS_REMOVED')
  );
});
test('recursive models terminate, unused public DTOs compare in both assignment directions, type exports add/remove', () => {
  assert.ok(finding('GET /recursive', 'default-data', 'BREAKING').length);
  for (const [name, rule] of [
    ['Removed', 'CLIENT_EXPORT_REMOVED'],
    ['Added', 'CLIENT_EXPORT_ADDED']
  ])
    assert.ok(
      fixture.result.facts.some(
        fact => fact.generatedSymbols.some(symbol => symbol.endsWith('#' + name)) && fact.ruleId === rule
      )
    );
});
