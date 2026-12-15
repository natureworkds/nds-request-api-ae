import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { validateRootConfig } from '../../../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../../../ae/src/cli/sources/source-normalize.js';
import { createChangeReport } from '../../../../ae/src/cli/reports/change-report.js';
export const ref = name => ({ $ref: '#/components/schemas/' + name });
export const json = schema => ({ 'application/json': { schema } });
export function directionSpec(version = '3.1.0') {
  return {
    openapi: version,
    info: { title: 'Synthetic directional contracts', version: '1' },
    security: [],
    paths: {
      '/input': {
        post: {
          operationId: 'sendInput',
          requestBody: { required: true, content: json(ref('Input')) },
          responses: { 204: { description: 'empty' } }
        }
      },
      '/output': {
        get: { operationId: 'getOutput', responses: { 200: { description: 'ok', content: json(ref('Output')) } } }
      }
    },
    components: {
      schemas: { Input: { type: 'string', enum: ['A', 'B'] }, Output: { type: 'string', enum: ['A', 'B'] } }
    }
  };
}
export async function reportPair(before, after, run = value => value) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds directional pair '));
  const source = validateRootConfig(
    {
      version: 1,
      sources: [
        { id: 'orders', origin: 'backend', output: 'src/api/orders', spec: { type: 'file', path: 'spec.json' } }
      ]
    },
    root
  ).sources[0];
  try {
    const load = async spec => {
      await writeFile(path.join(root, 'spec.json'), JSON.stringify(spec));
      return loadSource(root, source);
    };
    const baseline = await load(before),
      subject = await load(after);
    return await run({ report: await createChangeReport(baseline, subject, source), baseline, subject, source });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
export function mutateModel(name, old, next, version = '3.1.0') {
  const before = directionSpec(version),
    after = directionSpec(version);
  before.components.schemas[name] = old;
  after.components.schemas[name] = next;
  return [before, after];
}
