import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import test from 'node:test';
import { minimalModuleFiles } from '../../scripts/verification/browser/browser-module-repro-fixture-v3.mjs';
import { browserModuleGraph, staticComponents } from '../../scripts/verification/browser/browser-module-graph-v3.mjs';

test('静态循环不把动态边误计为循环，保留自环与互相导入', () => {
  assert.deepEqual(
    staticComponents(
      ['a', 'b', 'c', 'd'],
      [
        { from: 'a', to: 'b', kind: 'static' },
        { from: 'b', to: 'a', kind: 'reexport' },
        { from: 'b', to: 'c', kind: 'dynamic' },
        { from: 'c', to: 'a', kind: 'static' },
        { from: 'd', to: 'd', kind: 'static' }
      ]
    ),
    [['a', 'b'], ['d']]
  );
});

test('真实语法解析区分注释、静态/动态导入、未知表达式、缺文件与预加载提示', async () => {
  const base = await mkdtemp('.workbuddy/module-graph-test-');
  await mkdir(base + '/assets');
  await writeFile(base + '/index.html', '<script type="module" src="/assets/entry.js"></script>');
  await writeFile(
    base + '/assets/entry.js',
    [
      '// import "./comment-only.js";',
      'import { value } from "./dep.js";',
      'export { value };',
      'import(`./lazy.js`);',
      'import(variable);',
      'const hints=["assets/lazy.js","assets/style.css"];'
    ].join('\n')
  );
  await writeFile(base + '/assets/dep.js', 'export const value=1;');
  await writeFile(base + '/assets/lazy.js', 'export { value } from "./dep.js";');
  const graph = await browserModuleGraph(base);
  assert.equal(graph.parseDiagnostics.length, 0);
  assert.deepEqual(graph.entries, ['assets/entry.js']);
  assert.equal(
    graph.edges.some(edge => edge.specifier.includes('comment-only')),
    false
  );
  assert.equal(graph.edges.find(edge => edge.kind === 'dynamic').to, 'assets/lazy.js');
  assert.equal(graph.unresolvedDynamic.length, 1);
  assert.deepEqual(
    graph.missing.map(edge => edge.to),
    ['assets/style.css']
  );
  assert.deepEqual(graph.staticCycles, []);
});

test('最小复现保留真实静态环与动态回指，不引入 AE 或框架依赖', async () => {
  const base = await mkdtemp('.workbuddy/module-repro-test-');
  await mkdir(base + '/assets');
  for (const [file, body] of minimalModuleFiles()) await writeFile(base + file, body);
  const graph = await browserModuleGraph(base);
  assert.equal(graph.missing.length, 0);
  assert.equal(graph.edges.filter(edge => edge.external).length, 0);
  assert.equal(graph.unresolvedDynamic.length, 0);
  assert.deepEqual(graph.staticCycles, [['assets/cycle-dep.js', 'assets/cycle-entry.js']]);
  assert.ok(graph.mixedCycles.some(group => group.includes('assets/backref-entry.js')));
});
