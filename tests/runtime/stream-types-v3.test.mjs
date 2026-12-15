import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { streamTypeFixture, eventTypeProbe } from '../fixtures/runtime/stream-types-v3.mjs';
let fixture;
before(async () => {
  fixture = await streamTypeFixture();
});
after(async () => {
  await fixture?.dispose();
});
const watch = 'GET /events/{topic}';
const facts = (result, facet, severity) =>
  result.facts.filter(
    f => f.operationKeys.includes(watch) && f.facet === facet && (!severity || f.severity === severity)
  );
const complete = result => assert.equal(result.status, 'complete', JSON.stringify(result.issues));

test('actual mixed HTTP/SSE source compares all facades and unchanged unknown messages completely', async () => {
  const result = await fixture.compare(fixture.baseline, fixture.baseline);
  complete(result);
  assert.equal(result.counts.operations, 3);
  assert.equal(result.sourceStatus.push, 'complete');
  assert.deepEqual(result.facts, []);
});
test('actual generated SSE parameter changes include required paths and real old stream calls', async () => {
  const spec = structuredClone(fixture.spec);
  spec.paths['/events/{topic}'].get.parameters.push({
    name: 'since',
    in: 'query',
    required: true,
    schema: { type: 'integer' }
  });
  const result = await fixture.compare(fixture.baseline, await fixture.build(spec));
  complete(result);
  assert.ok(
    facts(result, 'parameters', 'BREAKING').some(
      f => f.ruleId === 'CLIENT_INPUT_REQUIRED' && f.evidence.requiredPaths.some(p => p.includes('since'))
    )
  );
  assert.ok(
    facts(result, 'parameters', 'BREAKING').some(
      f => f.reasonCode === 'OLD_CALL_REJECTED' && f.consumerEvidence.baselineAccepted
    )
  );
  assert.ok(
    facts(result, 'signature', 'BREAKING').some(
      f => f.consumerEvidence?.baselineAccepted && f.evidence.newToOld === true
    )
  );
  assert.ok(facts(result, 'parameters').every(f => f.generatedSymbols[0].endsWith('.watch.stream')));
});
test('actual stream literal probes detect optional parameter removal, not hidden by structural assignment', async () => {
  const spec = structuredClone(fixture.spec);
  spec.paths['/events/{topic}'].get.parameters = spec.paths['/events/{topic}'].get.parameters.filter(
    p => p.name !== 'legacy'
  );
  const result = await fixture.compare(fixture.baseline, await fixture.build(spec));
  complete(result);
  assert.ok(
    facts(result, 'parameters', 'BREAKING').some(
      f =>
        f.reasonCode === 'OLD_INPUT_LITERAL_REJECTED' && f.consumerEvidence.memberPaths.some(p => p.includes('legacy'))
    )
  );
});
test('actual stream input enum widening is compatible while public DTO construction is separate', async () => {
  const spec = structuredClone(fixture.spec);
  spec.paths['/events/{topic}'].get.parameters.find(p => p.name === 'mode').schema.enum.push('B');
  const result = await fixture.compare(fixture.baseline, await fixture.build(spec));
  complete(result);
  assert.ok(facts(result, 'parameters', 'INFO').length);
  assert.equal(facts(result, 'parameters', 'BREAKING').length, 0);
});
test('HTTP/SSE protocol replacement is a breaking signature in both directions', async () => {
  const spec = structuredClone(fixture.spec);
  spec.paths['/events/{topic}'].get.responses[200].content = { 'application/json': { schema: { type: 'string' } } };
  const http = await fixture.build(spec);
  for (const [a, b] of [
    [fixture.baseline, http],
    [http, fixture.baseline]
  ]) {
    const result = await fixture.compare(a, b);
    complete(result);
    assert.ok(
      facts(result, 'signature', 'BREAKING').some(
        f => f.reasonCode === 'OPERATION_PROTOCOL_CHANGED' && f.evidence.newToOld === false
      )
    );
  }
});
test('HTTP response schema changes do not fabricate a stream-event change for unknown SSE data', async () => {
  const spec = structuredClone(fixture.spec);
  spec.components.schemas.DeclaredHttpBody.properties.fakeMessageType.enum.push('two');
  const result = await fixture.compare(fixture.baseline, await fixture.build(spec));
  complete(result);
  assert.equal(result.facts.filter(f => f.facet === 'stream-event').length, 0);
  assert.ok(
    result.facts.some(f => f.facet === 'public-type' && f.generatedSymbols.some(s => s.endsWith('#DeclaredHttpBody')))
  );
});
test('type-only explicit TEvent probe compares real generated models, including optional consumer reads', async () => {
  const spec = structuredClone(fixture.spec);
  delete spec.components.schemas.DeclaredHttpBody.properties.note;
  const result = await fixture.compare(eventTypeProbe(fixture.baseline), eventTypeProbe(await fixture.build(spec)));
  complete(result);
  assert.ok(
    facts(result, 'stream-event', 'BREAKING').some(
      f =>
        f.reasonCode === 'PUBLIC_PROPERTY_READ_REJECTED' && f.consumerEvidence.memberPaths.some(p => p.includes('note'))
    )
  );
});
test('type-only message widening and loss of known data to unknown are breaking; unknown to known is compatible', async () => {
  const spec = structuredClone(fixture.spec);
  spec.components.schemas.DeclaredHttpBody.properties.fakeMessageType.enum.push('two');
  const wide = await fixture.compare(eventTypeProbe(fixture.baseline), eventTypeProbe(await fixture.build(spec)));
  complete(wide);
  assert.ok(facts(wide, 'stream-event', 'BREAKING').length);
  const lost = await fixture.compare(eventTypeProbe(fixture.baseline), fixture.baseline);
  complete(lost);
  assert.ok(facts(lost, 'stream-event', 'BREAKING').length);
  const known = await fixture.compare(fixture.baseline, eventTypeProbe(fixture.baseline));
  complete(known);
  assert.ok(facts(known, 'stream-event', 'INFO').length);
  assert.equal(facts(known, 'stream-event', 'BREAKING').length, 0);
});
test('type-only any event contract remains explicitly partial instead of being declared compatible', async () => {
  const result = await fixture.compare(
    eventTypeProbe(fixture.baseline, 'any'),
    eventTypeProbe(fixture.baseline, 'any')
  );
  assert.equal(result.status, 'partial');
  assert.ok(result.issues.some(i => i.code === 'CLIENT_TYPE_ANY_UNPROVED'));
});
