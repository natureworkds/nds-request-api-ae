import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { writeFile, readFile } from 'node:fs/promises';
import ts from 'typescript';
import { validateRootConfig } from '../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../ae/src/cli/sources/source-normalize.js';
import { referenceDocumentId } from '../../ae/src/cli/model/source-identity.js';
import { cliFixture, diagnostic } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { spec, response } from '../fixtures/cli/generation/canonical-source-v3.mjs';
const ok = result => assert.equal(result.code, 0, result.stderr);
const selected = ['--source', 'orders'];
async function serve(handler, run) {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
const models = {
  A: { type: 'object', required: ['z', 'a'], properties: { a: { type: 'string' }, z: { type: 'string' } } },
  B: { type: 'integer' }
};
function externalSpec() {
  const input = spec();
  input.components = { schemas: { A: { $ref: './a.json#/A' }, B: { $ref: './b.json#/B' } } };
  input.paths['/items'].get.responses[200] = response({ $ref: '#/components/schemas/A' });
  return input;
}

test('final redirected representation determines stable identity and ref base, independent of local server port', async () => {
  let first;
  for (const repeat of [0, 1])
    await serve(
      (req, res) => {
        if (req.url === '/start') {
          res.writeHead(307, { Location: '/docs/root.json' }).end();
          return;
        }
        if (req.url === '/docs/a.json' || req.url === '/docs/b.json') {
          res.writeHead(307, { Location: '/docs/models.json' }).end();
          return;
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(req.url === '/docs/root.json' ? externalSpec() : models));
      },
      async base => {
        const source = validateRootConfig(
          {
            version: 1,
            sources: [
              {
                id: 'orders',
                origin: 'backend',
                output: 'src/api/orders',
                spec: { type: 'url', url: base + '/start', redirects: 'same-origin' }
              }
            ]
          },
          '/project'
        ).sources[0];
        const loaded = await loadSource('/project', source, {});
        assert.equal(loaded.dependencies.length, 2);
        assert.equal(JSON.stringify(loaded.dependencies).includes(base), false);
        if (repeat) {
          assert.equal(loaded.specSha256, first.specSha256);
          assert.deepEqual(loaded.dependencies, first.dependencies);
        } else first = loaded;
      }
    );
});

test('same final URL changing behind two aliases fails instead of mixing resource versions', async () => {
  let reads = 0;
  await serve(
    (req, res) => {
      if (req.url === '/a.json' || req.url === '/b.json') {
        res.writeHead(307, { Location: '/models.json' }).end();
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(req.url === '/root.json' ? externalSpec() : { ...models, revision: ++reads }));
    },
    async base => {
      const source = validateRootConfig(
        {
          version: 1,
          sources: [
            {
              id: 'orders',
              origin: 'backend',
              output: 'src/api/orders',
              spec: { type: 'url', url: base + '/root.json', redirects: 'same-origin' }
            }
          ]
        },
        '/project'
      ).sources[0];
      await assert.rejects(
        loadSource('/project', source, {}),
        error => error.diagnostic?.code === 'SOURCE_DOCUMENT_CHANGED'
      );
    }
  );
});

test('distinct URL paths/queries keep distinct identities; origins are not persisted into opaque ids', () => {
  const root = 'https://one.invalid/docs/root.json';
  const one = referenceDocumentId('https://one.invalid/docs/model.json?version=1', root);
  assert.match(one, /^ref:[a-f0-9]{64}$/u);
  assert.notEqual(one, referenceDocumentId('https://one.invalid/docs/model.json?version=2', root));
  assert.notEqual(
    referenceDocumentId('https://one.invalid//docs/model.json', root),
    referenceDocumentId('https://one.invalid/docs/model.json', root)
  );
  assert.equal(
    one,
    referenceDocumentId('https://two.invalid:9000/docs/model.json?version=1', 'https://two.invalid:9000/docs/root.json')
  );
});

function declarations(text) {
  const source = ts.createSourceFile('client.ts', text, ts.ScriptTarget.Latest, true);
  return new Map(
    source.statements
      .filter(node => node.name?.text?.startsWith('NdsExternal'))
      .map(node => [node.name.text, node.getText(source)])
  );
}
test('real Orval output stays byte-stable for semantic reorder; adding an earlier reference preserves existing model declarations', async () =>
  cliFixture(async ({ root, invoke, capture, json }) => {
    const input = spec();
    input.tags = [{ name: 'z' }, { name: 'a' }];
    input.components = { schemas: { A: { $ref: './model-a.json#/A' }, B: { $ref: './model-b.json#/B' } } };
    input.paths['/items'].get.responses[200] = response({ $ref: '#/components/schemas/A' });
    input.paths['/second'] = {
      get: { operationId: 'second', security: [], responses: { 200: response({ $ref: '#/components/schemas/B' }) } }
    };
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(input));
    await writeFile(path.join(root, 'model-a.json'), JSON.stringify({ A: models.A }));
    await writeFile(path.join(root, 'model-b.json'), JSON.stringify({ B: models.B }));
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    const before = await capture();
    const old = declarations(await readFile(path.join(root, 'src/api/orders/orders.ts'), 'utf8'));
    assert.ok(old.size > 0);
    input.tags.reverse();
    input.paths = { '/second': input.paths['/second'], '/items': input.paths['/items'] };
    input.components.schemas = { B: input.components.schemas.B, A: input.components.schemas.A };
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(input));
    const checked = await invoke(['check', ...selected]);
    ok(checked);
    assert.match(checked.stdout, /spec unchanged/u);
    ok(await invoke(['pull', ...selected]));
    const noCandidate = await invoke(['diff', ...selected]);
    assert.equal(noCandidate.code, 1);
    assert.equal(diagnostic(noCandidate).code, 'CLI_SOURCE_STATE_INVALID');
    ok(await invoke(['generate', ...selected]));
    assert.deepEqual(await capture(), before);
    const original = await json('.nds-api/baseline/orders/openapi.json');
    input.paths['/first'] = {
      get: { operationId: 'first', security: [], responses: { 200: response({ $ref: './model-new.json#/New' }) } }
    };
    await writeFile(path.join(root, 'model-new.json'), JSON.stringify({ New: { type: 'boolean' } }));
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(input));
    ok(await invoke(['pull', ...selected]));
    ok(await invoke(['apply', ...selected]));
    const updated = await json('.nds-api/baseline/orders/openapi.json');
    assert.equal(updated.components.schemas.A.$ref, original.components.schemas.A.$ref);
    assert.equal(updated.components.schemas.B.$ref, original.components.schemas.B.$ref);
    const next = declarations(await readFile(path.join(root, 'src/api/orders/orders.ts'), 'utf8'));
    for (const [name, text] of old) assert.equal(next.get(name), text, name);
  }));
