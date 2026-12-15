import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

test('SSE actual emitted declarations preserve unknown/default, inferred decoder and control semantics', async () => {
  const file = path.resolve(import.meta.dirname, 'sse-v3-consumer.ts');
  const source = `import {createSseClient} from '../../ae/dist/client/sse.js';
import type {NdsAPI} from '../../ae/dist/client/core.js';
declare const instance: NdsAPI;
async function consume() {
  const raw = createSseClient(instance, {origin: 'a', path: '/events'});
  for await (const event of raw) {
    const text: string = event.rawData;
    // @ts-expect-error No decoder/schema means payload stays unknown.
    const invented: {id: string} = event.data;
  }
  const typed = createSseClient(instance, {origin: 'a', path: '/events', decoder: raw => String(raw).length});
  for await (const event of typed) {
    const length: number = event.data;
    // @ts-expect-error Decoder result is number, not a string DTO.
    const text: string = event.data;
  }
  const off: () => void = typed.onError(error => { const code: string = error.errorCode; });
  const connection: Promise<void> = typed.connect();
  typed.close(); off();
  // @ts-expect-error HTTP withResponse is not a stream option.
  createSseClient(instance, {origin:'a', path:'/events', withResponse:true});
}
`;
  const options = {
    noEmit: true,
    strict: true,
    exactOptionalPropertyTypes: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022
  };
  const host = ts.createCompilerHost(options),
    exists = host.fileExists,
    read = host.readFile;
  host.fileExists = name => path.resolve(name) === file || exists(name);
  host.readFile = name => (path.resolve(name) === file ? source : read(name));
  const program = ts.createProgram([file], options, host);
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
    []
  );
  const pkg = JSON.parse(await readFile('ae/package.json', 'utf8'));
  assert.equal(pkg.exports['./sse'].types, './dist/client/sse.d.ts');
  assert.equal(pkg.exports['./ws'].types, './dist/client/ws.d.ts');
  for (const target of Object.values(pkg.exports['./sse']))
    assert.ok((await readFile(path.join('ae', target))).byteLength > 0);
});
