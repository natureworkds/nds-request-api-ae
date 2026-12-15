import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateRootConfig } from '../../../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../../../ae/src/cli/sources/source-normalize.js';
export const response = schema => ({ description: 'ok', content: { 'application/json': { schema } } });
export const spec = () => ({
  openapi: '3.1.0',
  info: { title: 'Canonical fixture', version: '1' },
  paths: {
    '/items': { get: { operationId: 'listItems', security: [], responses: { 200: response({ type: 'string' }) } } }
  }
});
export async function sourceFixture(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds canonical source '));
  await mkdir(path.join(root, 'spec'));
  const source = validateRootConfig(
    {
      version: 1,
      sources: [
        { id: 'orders', origin: 'backend', output: 'src/api/orders', spec: { type: 'file', path: 'spec/root.json' } }
      ]
    },
    root
  ).sources[0];
  const write = (file, data) => writeFile(path.join(root, 'spec', file), JSON.stringify(data));
  try {
    await run({ root, source, write, load: () => loadSource(root, source) });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
