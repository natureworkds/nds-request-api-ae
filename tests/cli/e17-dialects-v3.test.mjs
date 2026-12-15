import test from 'node:test';
import assert from 'node:assert/strict';
import { reportPair } from '../fixtures/cli/comparison/direction-v3.mjs';
import { e17ReadWriteCases } from '../fixtures/cli/comparison/e17-dialects-v3.mjs';
import { e17MatrixCase } from '../fixtures/cli/comparison/e17-matrix-v3.mjs';
test('F37 readOnly/writeOnly request/response contexts, both directions and OAS dialect switches', async t => {
  for (const item of e17ReadWriteCases()) await t.test(`${item.version}/${item.id}`, () => e17MatrixCase(item));
});
test('F22 necessary Swagger2 references fail validation rather than being admitted as partial', async () => {
  const item = e17ReadWriteCases().find(item => item.version === '2.0');
  item.after.paths['/input'].post.parameters[0].schema.$ref = '#/definitions/Missing';
  await assert.rejects(reportPair(item.before, item.after), error =>
    /REFERENCE|REF|SOURCE_INVALID/u.test(error.diagnostic?.code)
  );
});
