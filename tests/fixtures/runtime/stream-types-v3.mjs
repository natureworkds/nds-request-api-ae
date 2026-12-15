import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { streamProject, streamSpec } from './stream-generated-v3.mjs';
import { loadSource } from '../../../ae/src/cli/sources/source-normalize.js';
import { prepareGeneratedTree } from '../../../ae/src/cli/generation/generator.js';
import { verifyGeneratedTree } from '../../../ae/src/cli/generation/generation-integrity.js';
import { runClientTypeWorker } from '../../../ae/src/cli/analysis/client/client-type-analysis.js';

export async function streamTypeFixture() {
  const spec = streamSpec();
  spec.paths['/events/{topic}'].get.parameters.push(
    { name: 'legacy', in: 'query', schema: { type: 'string' } },
    { name: 'mode', in: 'query', schema: { type: 'string', enum: ['A'] } }
  );
  spec.components.schemas.DeclaredHttpBody.properties.note = { type: 'string' };
  spec.components.schemas.DeclaredHttpBody.properties.fakeMessageType.enum = ['one'];
  spec.paths['/plain'] = {
    get: {
      operationId: 'read',
      tags: ['normal'],
      responses: {
        200: {
          description: 'ordinary HTTP',
          content: { 'application/json': { schema: { type: 'string' } } }
        }
      }
    }
  };
  const fixture = await streamProject(spec);
  let sequence = 0;
  const build = async input => {
    const target = path.join(fixture.root, '.nds-api', 'probe-' + sequence++);
    await mkdir(target, { recursive: true });
    await writeFile(path.join(fixture.root, 'events.json'), JSON.stringify(input));
    const loaded = await loadSource(fixture.root, fixture.source);
    const generated = await prepareGeneratedTree([{ source: fixture.source, canonical: loaded.canonical }], target);
    verifyGeneratedTree(target, generated);
    const result = {};
    async function walk(folder) {
      for (const entry of await readdir(path.join(target, folder), { withFileTypes: true })) {
        const file = folder + '/' + entry.name;
        if (entry.isDirectory()) await walk(file);
        else if (file.endsWith('.ts')) result[file] = await readFile(path.join(target, file), 'utf8');
      }
    }
    await walk('src/api');
    return result;
  };
  const compare = (before, after) =>
    runClientTypeWorker({
      root: fixture.root,
      before,
      after,
      sources: [
        {
          id: 'push',
          before: { output: 'src/api/push', origin: 'backend' },
          after: { output: 'src/api/push', origin: 'backend' }
        }
      ]
    });
  try {
    return { ...fixture, spec, build, compare, baseline: await build(spec) };
  } catch (error) {
    await fixture.dispose();
    throw error;
  }
}

/** Analysis-only ABI probe, never executed. It explicitly binds a real Orval DTO
 * as TEvent to test the public generic contract, not SDK message inference/decoding.
 * No DTO or cast is fabricated; the concrete runtime generator still emits unknown. */
export function eventTypeProbe(contents, eventType = 'DeclaredHttpBody') {
  return {
    ...contents,
    'src/api/push/mutator.ts': `
export {bindOperation,prepareRequest} from '../bind';
import {bindStreamOperation as actual} from '../bind';
import type {GeneratedStreamOperation} from 'quasar-app-extension-nds-request-api/generated';
import type {DeclaredHttpBody} from './push';
export function bindStreamOperation<P extends readonly unknown[]>(...args:Parameters<typeof actual<P>>):GeneratedStreamOperation<P,${eventType}>{
 throw new Error('Type-only probe; never execute');
}
`
  };
}
