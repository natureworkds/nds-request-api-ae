import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import { createClientTypeFixture } from '../fixtures/cli/comparison/client-types-v3.mjs';
import { runClientTypeWorker, analyzeClientTypes } from '../../ae/src/cli/analysis/client/client-type-analysis.js';
let fixture;
before(async () => {
  fixture = await createClientTypeFixture();
});
after(async () => {
  await fixture?.dispose();
});
test('identical types after whitespace/JSDoc changes produce no findings, never compare printed aliases as structure', async () => {
  const after = { ...fixture.input.before };
  after['src/api/typed/typed.ts'] += '\n/** Only a formatting/documentation difference. */\n';
  const result = await runClientTypeWorker({ ...fixture.input, after });
  assert.equal(result.status, 'complete', JSON.stringify(result.issues));
  assert.equal(result.facts.length, 0);
});
test('comparison distinguishes independently typed TData from TBody without claiming unwrap generation is implemented', async () => {
  const file = 'src/api/typed/typed.ts',
    text = fixture.input.before[file];
  // A legal candidate-type fault injection using the real generated model, not a handwritten DTO.
  const projected = text.replace(/HttpResult<Optional,\s*Optional,\s*200>/u, "HttpResult<Optional,Optional['id'],200>");
  assert.notEqual(projected, text);
  const result = await runClientTypeWorker({ ...fixture.input, after: { ...fixture.input.before, [file]: projected } });
  assert.equal(result.status, 'complete', JSON.stringify(result.issues));
  assert.ok(
    result.facts.some(
      fact =>
        fact.operationKeys.includes('GET /optional') && fact.facet === 'default-data' && fact.severity === 'BREAKING'
    )
  );
  assert.equal(
    result.facts.filter(fact => fact.operationKeys.includes('GET /optional') && fact.facet === 'raw-body').length,
    0
  );
});
test('readonly is tested by real property writes, even where TypeScript assignments accept both directions', async () => {
  const record = fixture.result.facts.find(
    fact => fact.facet === 'public-type' && fact.generatedSymbols.some(symbol => symbol.endsWith('#Optional'))
  );
  const file = record.before.file,
    text = fixture.input.before[file];
  const parsed = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const declaration = parsed.statements.find(
    node => (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name.text === 'Optional'
  );
  assert.ok(declaration);
  const members = ts.isInterfaceDeclaration(declaration) ? declaration.members : declaration.type.members;
  const member = members.find(node => ts.isPropertySignature(node) && node.name.getText(parsed) === 'id');
  assert.ok(member);
  const offset = member.getStart(parsed),
    readonly = text.slice(0, offset) + 'readonly ' + text.slice(offset);
  const result = await runClientTypeWorker({ ...fixture.input, after: { ...fixture.input.before, [file]: readonly } });
  assert.equal(result.status, 'complete', JSON.stringify(result.issues));
  assert.ok(
    result.facts.some(
      fact =>
        fact.reasonCode === 'PUBLIC_PROPERTY_WRITE_REJECTED' && fact.consumerEvidence.candidateTsCodes.includes(2540)
    )
  );
});
test('actual frozen bytes remain the comparison input after local source/config is invalid or contains executable plugins', async () => {
  await writeFile(path.join(fixture.root, 'spec.json'), 'invalid-source-must-not-be-read');
  await writeFile(path.join(fixture.root, 'trap.js'), "throw new Error('must-not-execute-host');");
  await writeFile(path.join(fixture.root, 'tsconfig.json'), '{"compilerOptions":{"plugins":[{"name":"./trap.js"}]}}');
  const result = await runClientTypeWorker(fixture.input);
  assert.equal(result.status, 'complete', JSON.stringify(result.issues));
  assert.deepEqual(result.facts, fixture.result.facts);
  assert.equal(result.inputSha256, fixture.result.inputSha256);
  assert.equal(result.dependencySha256, fixture.result.dependencySha256);
});
test('unknown formal template, explicit any and free generic models retain partial without using a regenerated old schema', async () => {
  for (const suffix of ['\nexport type Unprovable = any;\n', '\nexport interface Generic<T> { value: T }\n']) {
    const before = {
      ...fixture.input.before,
      'src/api/typed/typed.ts': fixture.input.before['src/api/typed/typed.ts'] + suffix
    };
    const result = await runClientTypeWorker({ ...fixture.input, before });
    assert.equal(result.sourceStatus.typed, 'partial');
    assert.ok(
      result.issues.some(issue => /ANY|GENERIC/u.test(issue.code)),
      JSON.stringify(result.issues)
    );
  }
  const before = {
    ...fixture.input.before,
    'src/api/typed/index.ts': fixture.input.before['src/api/typed/index.ts'].replace(
      'operations.create',
      'operations.unknownCreate'
    )
  };
  const result = await runClientTypeWorker({ ...fixture.input, before });
  assert.equal(result.status, 'partial');
});
test('bounded worker failures, bad messages and deadlines are advisory partial and terminate physical work', async () => {
  const entry = new URL('../fixtures/cli/workflow/host-worker-failure-v3.mjs', import.meta.url);
  for (const config of ['error', 'exit', 'invalid', 'secret']) {
    const result = await runClientTypeWorker({ ...fixture.input, config }, 2000, entry);
    assert.equal(result.status, 'partial');
    assert.equal(JSON.stringify(result).includes('private-worker-error'), false);
  }
  const result = await runClientTypeWorker(
    fixture.input,
    1000,
    new URL('../fixtures/cli/workflow/host-worker-silent-v3.mjs', import.meta.url)
  );
  assert.equal(result.issues[0].code, 'CLIENT_TYPE_TIMEOUT');
  await new Promise(resolve => setTimeout(resolve, 1200));
  await assert.rejects(access(path.join(fixture.root, 'late-worker-write')), { code: 'ENOENT' });
});
test('invalid frozen source decoding and byte limits cannot become generation hard errors or compatible results', async () => {
  const source = { source: { id: 'typed', output: 'src/api/typed', origin: 'backend' } };
  const previous = { manifest: null, contents: new Map([['src/api/test.ts', Buffer.from([0xff])]]) };
  const result = await analyzeClientTypes(fixture.root, previous, new Map(), [source]);
  assert.equal(result.status, 'partial');
});
