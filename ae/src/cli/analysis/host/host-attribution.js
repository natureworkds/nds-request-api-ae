import ts from 'typescript';
import path from 'node:path';
import { inside } from './host-snapshot.js';
/** @typedef {import('./host-impact-types.js').HostIssue} HostIssue */

/** Diagnostic text participates only in memory comparison, never in report messages.
 * @param {import('typescript').Diagnostic} diagnostic
 */
export function diagnosticIdentity(diagnostic) {
  return JSON.stringify([
    diagnostic.file?.fileName,
    diagnostic.start,
    diagnostic.length,
    diagnostic.code,
    ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
  ]);
}

/** Conservative proof from symbols/types/call signatures at the affected expression.
 * Errors without such a link are explicitly unattributed, not guessed from file name.
 * @param {import('typescript').Diagnostic} diagnostic @param {import('typescript').Program} program
 * @param {Set<string>} generated @param {(file:string)=>string} canonical
 */
function generatedLink(diagnostic, program, generated, canonical) {
  if (!diagnostic.file || diagnostic.start === undefined) return false;
  const source = diagnostic.file,
    checker = program.getTypeChecker();
  /** @type {import('typescript').Node} */
  let focus = source;
  const offset = diagnostic.start;
  /** @param {import('typescript').Node} node */
  function locate(node) {
    if (node.pos <= offset && node.end > offset) {
      focus = node;
      ts.forEachChild(node, locate);
    }
  }
  locate(source);
  for (let depth = 0; depth < 8 && focus.parent && !ts.isStatement(focus); depth++) {
    if (
      ts.isCallExpression(focus) ||
      ts.isPropertyAccessExpression(focus) ||
      ts.isElementAccessExpression(focus) ||
      ts.isVariableDeclaration(focus) ||
      ts.isBinaryExpression(focus)
    )
      break;
    focus = focus.parent;
  }
  /** @param {import('typescript').Symbol|undefined} symbol */
  const symbolFromGenerated = symbol => {
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return (
      symbol?.declarations?.some(declaration => generated.has(canonical(declaration.getSourceFile().fileName))) ?? false
    );
  };
  let found = false,
    visited = 0;
  /** @param {import('typescript').Node} node */
  function inspect(node) {
    if (found || ++visited > 1000) return;
    if (symbolFromGenerated(checker.getSymbolAtLocation(node))) {
      found = true;
      return;
    }
    const type = checker.getTypeAtLocation(node);
    if (symbolFromGenerated(type.aliasSymbol) || symbolFromGenerated(type.getSymbol())) {
      found = true;
      return;
    }
    if (ts.isCallExpression(node)) {
      const declaration = checker.getResolvedSignature(node)?.declaration;
      if (declaration && generated.has(canonical(declaration.getSourceFile().fileName))) {
        found = true;
        return;
      }
    }
    ts.forEachChild(node, inspect);
  }
  inspect(focus);
  return found;
}

/** @param {readonly import('typescript').Diagnostic[]} before @param {readonly import('typescript').Diagnostic[]} after
 * @param {import('typescript').Program} program @param {string} root @param {Set<string>} generated
 * @param {(file:string)=>string} canonical
 */
export function attributeDiagnostics(before, after, program, root, generated, canonical) {
  const old = new Set(before.map(diagnosticIdentity));
  const counts = { existing: 0, incompatible: 0, unattributed: 0 };
  /** @type {HostIssue[]} */
  const issues = [];
  const unique = new Set();
  for (const diagnostic of after) {
    const identity = diagnosticIdentity(diagnostic);
    if (unique.has(identity)) continue;
    unique.add(identity);
    const category = old.has(identity)
      ? 'existing'
      : generatedLink(diagnostic, program, generated, canonical)
        ? 'incompatible'
        : 'unattributed';
    counts[category]++;
    if (issues.length >= 100) continue;
    const file = diagnostic.file;
    const location =
      file && diagnostic.start !== undefined ? file.getLineAndCharacterOfPosition(diagnostic.start) : null;
    const documentId =
      file && inside(root, file.fileName)
        ? path.relative(root, file.fileName).replaceAll('\\', '/')
        : 'host-dependency';
    const pointer = location ? `line:${location.line + 1}:column:${location.character + 1}` : '';
    const code =
      category === 'existing'
        ? 'HOST_TYPES_EXISTING'
        : category === 'incompatible'
          ? 'HOST_CALL_INCOMPATIBLE'
          : 'HOST_TYPES_UNATTRIBUTED';
    const advice =
      category === 'existing'
        ? '宿主原有诊断，请独立修复。'
        : category === 'incompatible'
          ? '新增诊断与生成API的符号/类型有关，请检查调用参数、返回字段或导出；是否采用由使用者决定。'
          : '新增诊断尚不能可靠归因，请人工复核；不认定为API破坏。';
    issues.push({
      scope: 'client',
      level: 'warning',
      code,
      documentId,
      pointer,
      tsCode: diagnostic.code,
      message: `${documentId}${location ? ':' + (location.line + 1) + ':' + (location.character + 1) : ''} TS${diagnostic.code}：${advice}`
    });
  }
  return { counts, issues };
}
