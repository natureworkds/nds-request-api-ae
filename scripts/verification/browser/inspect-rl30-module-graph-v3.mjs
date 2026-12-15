import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { browserModuleGraph } from './browser-module-graph-v3.mjs';
import { auditClientTarball } from '../../distribution/audit.mjs';
import { alpha13, hash } from '../resources/resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [source, output] = process.argv.slice(2);
assert.match(source, /^\.workbuddy\/dev16-alpha13-rl30-[a-z0-9-]+$/u);
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/[a-z0-9-]+\.json$/u);
const archive = await auditClientTarball('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.13.tgz');
assert.equal(archive.sha256, alpha13.sha256);
for (const [file, digest] of Object.entries(archive.hashes))
  assert.equal(
    hash(await readFile(path.join(source, 'host/node_modules/quasar-app-extension-nds-request-api', file))),
    digest
  );
const graphs = {};
for (const ui of ['naive', 'antd']) {
  const graph = await browserModuleGraph(source + '/' + ui + '/dist');
  assert.equal(graph.parseDiagnostics.length, 0);
  assert.equal(graph.missing.length, 0);
  assert.equal(graph.entries.length, 1);
  graphs[ui] = graph;
}
const record = {
  version: '1.0',
  date: '2026-12-06',
  candidate: alpha13,
  source,
  graphs,
  revisionHistory: [
    { version: '1.0', date: '2026-12-06', summary: '冻结生产字节的静态/动态模块图与循环分组；不推断运行顺序或根因。' }
  ]
};
await writeFile(output, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(graphs).map(([ui, graph]) => [
        ui,
        {
          entries: graph.entries,
          js: graph.nodes.filter(node => node.kind === 'js').length,
          edges: graph.edges.length,
          cycles: graph.staticCycles,
          mixedCycles: graph.mixedCycles,
          unresolved: graph.unresolvedDynamic.length
        }
      ])
    )
  )
);
