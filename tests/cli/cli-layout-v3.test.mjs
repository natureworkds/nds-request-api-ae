import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { sourceHash } from '../../ae/src/cli/profiles/source-hash.js';
import { auditedPath, checkCliLayout } from '../../scripts/distribution/cli-layout.mjs';

const cli = fileURLToPath(new URL('../../ae/src/cli/', import.meta.url));
const files = (await readdir(cli, { recursive: true, withFileTypes: true }))
  .filter(file => file.isFile() && !file.name.startsWith('.'))
  .map(file => posix.join(file.parentPath.replaceAll('\\', '/'), file.name));

test('CLI package layout rejects missing resources, old duplicates and logical hash collisions', async () => {
  const pkg = { version: '3.0.0-rc.2', bin: { 'nds-api': 'src/cli/bin.js' } };
  const entries = new Set(files.map(file => 'package/src/cli/' + relative(cli, file).replaceAll('\\', '/')));
  checkCliLayout(pkg, entries);
  const old = 'src/cli/generator.js';
  assert.equal(auditedPath('3.0.0-rc.1', old), old);
  assert.equal(auditedPath(pkg.version, old), 'src/cli/generation/generator.js');
  assert.throws(() => checkCliLayout(pkg, new Set([...entries, 'package/' + old])), /Unexpected flat/);
  for (const file of entries) {
    if (!/worker\.js$|\.schema\.json$|\.template\.ts\.txt$/u.test(file)) continue;
    const damaged = new Set(entries);
    damaged.delete(file);
    assert.throws(() => checkCliLayout(pkg, damaged), /Missing published CLI/);
  }
  assert.throws(() => sourceHash(['./generation-profile.js', '../another/generation-profile.js']), /Duplicate/);
});

test('CLI domains resolve their runtime imports without cross-domain cycles', async () => {
  const graph = new Map();
  for (const file of files.filter(file => file.endsWith('.js'))) {
    const domain = posix.dirname(file);
    const imports = new Set();
    const source = await readFile(file, 'utf8');
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) imports.add(node.moduleSpecifier?.text);
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword)
        imports.add(node.arguments[0]?.text);
      ts.forEachChild(node, visit);
    }
    visit(ast);
    for (const match of source.matchAll(/new URL\('([^']+-worker\.js)'/gu)) imports.add(match[1]);
    for (const spec of imports) {
      if (!spec?.startsWith('.')) continue;
      const target = posix.join(domain, spec);
      assert(files.includes(target), file + ' -> ' + spec);
      const next = posix.dirname(target);
      if (next === domain) continue;
      if (!graph.has(domain)) graph.set(domain, new Set());
      graph.get(domain).add(next);
    }
  }
  const done = new Set();
  function walk(domain, stack) {
    if (done.has(domain)) return;
    assert(!stack.includes(domain), [...stack, domain].join(' -> '));
    for (const next of graph.get(domain) ?? []) walk(next, [...stack, domain]);
    done.add(domain);
  }
  for (const domain of graph.keys()) walk(domain, []);
});
