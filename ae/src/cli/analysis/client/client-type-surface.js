import ts from 'typescript';
import { inspectGeneratedSource } from '../../generation/generated-inspection.js';
import { unavailable } from './client-type-program.js';
/** @typedef {ReturnType<import('./client-type-program.js').clientTypeProgram>} Context */
/** @param {Context} context @param {ts.Symbol} symbol */
export const symbolType = (context, symbol) =>
  context.checker.getTypeOfSymbolAtLocation(
    symbol,
    symbol.valueDeclaration ??
      symbol.declarations?.[0] ??
      context.program.getSourceFiles()[0] ??
      unavailable('CLIENT_TYPE_DECLARATION_UNAVAILABLE')
  );
/** @param {Context} context @param {ts.Symbol|undefined} symbol */
export function location(context, symbol) {
  const declaration = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
  if (!declaration) return null;
  const file = declaration.getSourceFile(),
    position = file.getLineAndCharacterOfPosition(declaration.getStart(file));
  const relative = context.relative(file.fileName);
  if (!relative) return null;
  return { file: relative, line: position.line + 1, column: position.character + 1 };
}
/** @param {Context} context @param {ts.Type} type @param {readonly string[]} keys */
function propertyType(context, type, keys) {
  for (const key of keys) {
    const symbol = context.checker.getPropertyOfType(type, key);
    if (!symbol) return unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE');
    type = symbolType(context, symbol);
  }
  return type;
}
/** Validate each actual static/source/factory member against the inspected operation type.
 * @param {Context} context @param {'before'|'after'} side @param {string} sourceId @param {{output:string,origin:string}} source
 */
export function clientSurface(context, side, sourceId, source) {
  const clientFile = source.output + '/' + sourceId + '.ts',
    entryFile = source.output + '/index.ts';
  const client = context.module(side, clientFile),
    entry = context.module(side, entryFile);
  const facts = inspectGeneratedSource(client.source.text, entry.source.text, { id: sourceId, origin: source.origin });
  const root = context.module(side, 'src/api/index.ts'),
    factory = context.module(side, 'src/api/factory.ts');
  const value = (/** @type {Map<string,ts.Symbol>} */ exports, /** @type {string} */ name) =>
    symbolType(context, exports.get(name) ?? unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE'));
  const returnType = (/** @type {ts.Type} */ type) =>
    context.checker.getReturnTypeOfSignature(
      type.getCallSignatures()[0] ?? unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE')
    );
  /** @type {Map<string,import('./client-type-types.js').OperationSurface>} */
  const operations = new Map();
  for (const [identity, names] of Object.entries(facts.names)) {
    const flat = facts.exports[identity]?.flat ?? unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE');
    const symbol = client.exports.get(flat) ?? unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE');
    const type = symbolType(context, symbol);
    const kind = type.getSymbol()?.getName();
    if (!['GeneratedOperation', 'GeneratedStreamOperation'].includes(kind ?? ''))
      return unavailable('CLIENT_TYPE_OPERATION_UNSUPPORTED');
    const declarations = type.getSymbol()?.getDeclarations() ?? [];
    if (!declarations.length || !declarations.every(context.dependency))
      return unavailable('CLIENT_TYPE_OPERATION_UNSUPPORTED');
    const types = context.checker.getTypeArguments(/** @type {ts.TypeReference} */ (type));
    const [args, success, errors] = types;
    const stream = kind === 'GeneratedStreamOperation';
    if (types.length !== (stream ? 2 : 3) || !args || !success || !context.checker.isTupleType(args))
      return unavailable('CLIENT_TYPE_OPERATION_UNSUPPORTED');
    const callable = stream ? propertyType(context, type, ['stream']) : type;
    if (!callable.getCallSignatures().length || (stream && type.getCallSignatures().length))
      return unavailable('CLIENT_TYPE_OPERATION_UNSUPPORTED');
    for (const current of [
      propertyType(context, value(entry.exports, facts.sourceKey), [names.group, names.operation]),
      propertyType(context, returnType(value(entry.exports, 'createSourceApi')), [names.group, names.operation]),
      propertyType(context, value(root.exports, 'api'), [facts.sourceKey, names.group, names.operation]),
      propertyType(context, returnType(value(factory.exports, 'createGeneratedApi')), [
        facts.sourceKey,
        names.group,
        names.operation
      ])
    ])
      if (!context.checker.isTypeAssignableTo(type, current) || !context.checker.isTypeAssignableTo(current, type))
        return unavailable('CLIENT_TYPE_ENTRY_MISMATCH');
    const common = { type, callable, args, symbol, name: `api.${facts.sourceKey}.${names.group}.${names.operation}` };
    operations.set(
      identity,
      stream
        ? { ...common, kind: 'sse', event: success }
        : { ...common, kind: 'http', success, errors: errors ?? unavailable('CLIENT_TYPE_OPERATION_UNSUPPORTED') }
    );
  }
  const models = new Map([...client.exports].filter(([, symbol]) => !!(symbol.flags & ts.SymbolFlags.Type)));
  const operationExports = new Set(Object.values(facts.exports).flatMap(item => [item.flat, item.builder]));
  /** @type {Map<string,ts.Symbol>} */
  const values = new Map();
  for (const [name, symbol] of client.exports) {
    if (operationExports.has(name)) continue;
    const target = symbol.flags & ts.SymbolFlags.Alias ? context.checker.getAliasedSymbol(symbol) : symbol;
    if (!(target.flags & ts.SymbolFlags.Value)) continue;
    // Generated enums are const objects. Unknown mutable/function/class exports are not proven compatible.
    const declarations = target.getDeclarations() ?? [];
    if (
      !declarations.some(
        declaration =>
          ts.isEnumDeclaration(declaration) ||
          (ts.isVariableDeclaration(declaration) &&
            ts.isVariableDeclarationList(declaration.parent) &&
            Boolean(declaration.parent.flags & ts.NodeFlags.Const))
      )
    )
      unavailable('CLIENT_TYPE_VALUE_UNSUPPORTED');
    values.set(name, symbol);
  }
  return { operations, models, values, facts };
}
/** Property access over union branches, preserving status correlation through the complete success type elsewhere.
 * @param {Context} context @param {ts.Type} type @param {string} key */
export function indexedType(context, type, key) {
  const symbol = context.checker.getPropertyOfType(type, key);
  if (!symbol) return unavailable('CLIENT_TYPE_RESULT_UNSUPPORTED');
  return symbolType(context, symbol);
}

/** @param {import('./client-type-types.js').OperationSurface} operation */
export const operationTypes = operation =>
  operation.kind === 'sse' ? [operation.args, operation.event] : [operation.args, operation.success, operation.errors];
