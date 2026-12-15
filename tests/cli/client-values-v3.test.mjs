import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { createClientTypeFixture } from '../fixtures/cli/comparison/client-types-v3.mjs';
import { enumExtensionCases, enumExtensionSpec } from '../fixtures/cli/comparison/enum-extensions-v3.mjs';
import { runClientTypeWorker } from '../../ae/src/cli/analysis/client/client-type-analysis.js';

let fixture,
  input,
  spec,
  sequence = 0;
before(async () => {
  fixture = await createClientTypeFixture();
  spec = enumExtensionSpec(enumExtensionCases().find(item => item.id === 'oas3-names'));
  const generated = await fixture.build(spec, path.join(fixture.root, '.nds-api/value-before'));
  input = { ...fixture.input, before: generated, after: generated };
});
after(async () => {
  await fixture?.dispose();
});
async function compare(next, previous = input.before) {
  const generated = await fixture.build(next, path.join(fixture.root, '.nds-api/value-after-' + sequence++));
  const result = await runClientTypeWorker({ ...input, before: previous, after: generated });
  assert.equal(result.status, 'complete', JSON.stringify(result.issues));
  return result.facts.filter(fact => fact.facet === 'public-value');
}
test('actual enum member renames produce breaking value facts and old reads without any host consumption/config', async () => {
  await assert.rejects(access(path.join(fixture.root, 'tsconfig.json')), { code: 'ENOENT' });
  const renamed = enumExtensionSpec(enumExtensionCases().find(item => item.id === 'oas3-renamed'));
  const facts = await compare(renamed);
  for (const name of ['PayloadState', 'PayloadMode']) {
    const matching = facts.filter(fact => fact.generatedSymbols.some(symbol => symbol.endsWith('#' + name)));
    assert.ok(matching.some(fact => fact.severity === 'BREAKING'));
    assert.ok(
      matching.some(fact => fact.consumerEvidence?.candidateTsCodes.includes(7053)),
      JSON.stringify(matching)
    );
  }
  assert.ok(facts.some(fact => fact.consumerEvidence?.memberPaths.some(keys => keys.join('.') === 'Disabled')));
});
test('actual enum member removal and same-key literal changes preserve independent value-space evidence', async () => {
  const removed = structuredClone(spec),
    state = removed.components.schemas.Payload.properties.state;
  state.enum.shift();
  state['x-enumNames'].shift();
  const facts = await compare(removed);
  assert.ok(
    facts.some(
      fact => fact.severity === 'BREAKING' && fact.consumerEvidence?.memberPaths.some(keys => keys[0] === 'Disabled')
    )
  );
  const changed = structuredClone(spec);
  changed.components.schemas.Payload.properties.state.enum[0] = 'disabled';
  const changedFacts = await compare(changed);
  assert.ok(
    changedFacts.some(
      fact => fact.severity === 'BREAKING' && fact.consumerEvidence?.memberPaths.some(keys => keys[0] === 'Disabled')
    )
  );
});
test('new enum members are compatible for existing constant readers; equivalent member ordering is noise-free', async () => {
  const added = structuredClone(spec),
    state = added.components.schemas.Payload.properties.state;
  state.enum.push('standby');
  state['x-enumNames'].push('Waiting');
  const facts = await compare(added);
  assert.ok(facts.some(fact => fact.severity === 'INFO'));
  assert.ok(facts.every(fact => fact.severity !== 'BREAKING'));
  const reordered = structuredClone(spec);
  for (const key of ['state', 'mode']) {
    reordered.components.schemas.Payload.properties[key].enum.reverse();
    reordered.components.schemas.Payload.properties[key]['x-enumNames'].reverse();
  }
  assert.deepEqual(await compare(reordered), []);
});
test('unused exported enum constants are compared even with no operation association or host file', async () => {
  const unused = structuredClone(spec);
  unused.components.schemas.Spare = { type: 'string', enum: ['a', 'b'], 'x-enumNames': ['Alpha', 'Beta'] };
  const previous = await fixture.build(unused, path.join(fixture.root, '.nds-api/value-unused'));
  const facts = await compare(spec, previous);
  assert.ok(
    facts.some(
      fact =>
        fact.ruleId === 'CLIENT_EXPORT_REMOVED' &&
        fact.severity === 'BREAKING' &&
        fact.operationKeys.length === 0 &&
        fact.generatedSymbols.some(symbol => symbol.endsWith('#Spare'))
    )
  );
});
test('operation builders stay outside constant facts and unsupported mutable exports retain partial', async () => {
  const unchanged = await runClientTypeWorker(input);
  assert.equal(unchanged.status, 'complete');
  assert.deepEqual(unchanged.facts, []);
  const file = 'src/api/typed/typed.ts';
  const before = { ...input.before, [file]: input.before[file] + '\nexport let MutableValue = 1;\n' };
  const unknown = await runClientTypeWorker({ ...input, before, after: before });
  assert.equal(unknown.sourceStatus.typed, 'partial');
  assert.ok(unknown.issues.some(issue => issue.code === 'CLIENT_TYPE_VALUE_UNSUPPORTED'));
});
