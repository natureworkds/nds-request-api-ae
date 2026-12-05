import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import ts from 'typescript';

export function staticComponents(nodes, edges) {
  const adjacency = new Map(nodes.map(node => [node, []]));
  for (const edge of edges)
    if (['static', 'reexport'].includes(edge.kind) && adjacency.has(edge.from) && adjacency.has(edge.to))
      adjacency.get(edge.from).push(edge.to);
  const indexes = new Map(),
    low = new Map(),
    active = new Set(),
    stack = [],
    components = [];
  let index = 0;
  function visit(node) {
    indexes.set(node, index);
    low.set(node, index++);
    stack.push(node);
    active.add(node);
    for (const target of adjacency.get(node)) {
      if (!indexes.has(target)) {
        visit(target);
        low.set(node, Math.min(low.get(node), low.get(target)));
      } else if (active.has(target)) low.set(node, Math.min(low.get(node), indexes.get(target)));
    }
    if (low.get(node) !== indexes.get(node)) return;
    const group = [];
    let member;
    do {
      member = stack.pop();
      active.delete(member);
      group.push(member);
    } while (member !== node);
    if (group.length > 1 || adjacency.get(node).includes(node)) components.push(group.sort());
  }
  for (const node of nodes) if (!indexes.has(node)) visit(node);
  return components.sort((a, b) => a[0].localeCompare(b[0], 'en'));
}

export async function browserModuleGraph(directory) {
  const files = [];
  async function list(relative) {
    for (const entry of await readdir(path.join(directory, relative), { withFileTypes: true })) {
      const file = path.posix.join(relative, entry.name);
      if (entry.isDirectory()) await list(file);
      else if (entry.isFile()) files.push(file);
    }
  }
  await list('');
  files.sort();
  const names = new Set(files),
    nodes = [],
    edges = [],
    unresolvedDynamic = [],
    parseDiagnostics = [];
  const literal = node => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
  function reference(from, specifier, kind, position) {
    const bare = !specifier.startsWith('.') && !specifier.startsWith('/') && kind !== 'preload-hint';
    let target;
    if (!bare) {
      const spec = kind === 'preload-hint' && specifier.startsWith('assets/') ? '/' + specifier : specifier;
      const url = new URL(spec, 'https://graph.invalid/' + from);
      if (url.origin === 'https://graph.invalid') target = decodeURIComponent(url.pathname.slice(1));
    }
    edges.push({
      from,
      kind,
      specifier,
      ...(target ? { to: target, exists: names.has(target) } : { external: true }),
      position
    });
  }
  for (const file of files) {
    const bytes = await readFile(path.join(directory, file));
    const kind = /\.[cm]?js$/u.test(file) ? 'js' : file.endsWith('.html') ? 'html' : 'asset';
    nodes.push({ path: file, kind, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    if (kind === 'html') {
      const text = bytes.toString('utf8');
      for (const tag of text.matchAll(/<(script|link)\b[^>]*>/gu)) {
        const attributes = Object.fromEntries(
          Array.from(tag[0].matchAll(/([\w-]+)="([^"]*)"/gu), row => [row[1], row[2]])
        );
        if (tag[1] === 'script' && attributes.type === 'module' && attributes.src)
          reference(file, attributes.src, 'entry', tag.index);
        if (tag[1] === 'link' && attributes.rel === 'modulepreload' && attributes.href)
          reference(file, attributes.href, 'html-preload', tag.index);
      }
    }
    if (kind !== 'js') continue;
    const source = ts.createSourceFile(file, bytes.toString('utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    for (const diagnostic of source.parseDiagnostics)
      parseDiagnostics.push({
        file,
        position: diagnostic.start,
        code: diagnostic.code,
        message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
      });
    function visit(node) {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        literal(node.moduleSpecifier)
      )
        reference(
          file,
          node.moduleSpecifier.text,
          ts.isImportDeclaration(node) ? 'static' : 'reexport',
          node.getStart(source)
        );
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const argument = node.arguments[0];
        if (argument && literal(argument)) reference(file, argument.text, 'dynamic', node.getStart(source));
        else
          unresolvedDynamic.push({
            file,
            position: node.getStart(source),
            expression: node.getText(source).slice(0, 160)
          });
      }
      if (ts.isArrayLiteralExpression(node))
        for (const item of node.elements)
          if (literal(item) && /^assets\/[^/]+\.(?:js|css)$/u.test(item.text))
            reference(file, item.text, 'preload-hint', item.getStart(source));
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  edges.sort(
    (a, b) => a.from.localeCompare(b.from, 'en') || a.position - b.position || a.kind.localeCompare(b.kind, 'en')
  );
  const missing = edges.filter(edge => edge.to && !edge.exists);
  const jsNodes = nodes.filter(node => node.kind === 'js').map(node => node.path);
  const entries = edges.filter(edge => edge.kind === 'entry').map(edge => edge.to);
  assert.equal(new Set(files).size, files.length);
  return {
    parserVersion: ts.version,
    nodes,
    edges,
    entries,
    staticCycles: staticComponents(jsNodes, edges),
    mixedCycles: staticComponents(
      jsNodes,
      edges
        .filter(edge => ['static', 'reexport', 'dynamic'].includes(edge.kind))
        .map(edge => ({ ...edge, kind: 'static' }))
    ),
    missing,
    unresolvedDynamic,
    parseDiagnostics,
    scope:
      'Static/reexport and literal dynamic imports parsed from JS; HTML module entries/preloads and literal Vite asset hints separate. No execution graph, tree-shaking or arbitrary computed import inference.'
  };
}
