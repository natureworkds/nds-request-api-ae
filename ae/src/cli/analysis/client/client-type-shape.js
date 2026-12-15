import ts from 'typescript';
import { sha256 } from '../../foundation/local-files.js';
import { stableJSON } from '../../sources/source-normalize.js';
import { unavailable } from './client-type-program.js';
/** Canonical structural fingerprint detects changes even when TypeScript allows assignment both ways.
 * Names and literal values are hashed privately, not printed into reports. Cycles keep relative back edges.
 * External declarations share one identity in the common current dependency environment.
 * @param {ReturnType<import('./client-type-program.js').clientTypeProgram>} context
 */
export function createTypeShape(context) {
  const checker = context.checker;
  let remaining = 60000;
  /** @type {Set<ts.Symbol>} */
  let currentReferences = new Set();
  /** @type {Map<ts.Type,Set<ts.Symbol>>} */
  const references = new Map();
  /** @param {ts.Type} type @param {ts.Type[]} stack @returns {unknown} */
  const visit = (type, stack) => {
    for (const symbol of [type.getSymbol(), type.aliasSymbol]) if (symbol) currentReferences.add(symbol);
    if (--remaining < 0 || stack.length > 40) return unavailable('CLIENT_TYPE_GRAPH_LIMIT');
    if (type.flags & ts.TypeFlags.Any) return unavailable('CLIENT_TYPE_ANY_UNPROVED');
    if (
      type.flags &
      (ts.TypeFlags.TypeParameter | ts.TypeFlags.Conditional | ts.TypeFlags.IndexedAccess | ts.TypeFlags.Index)
    )
      return unavailable('CLIENT_TYPE_GENERIC_UNPROVED');
    const cycle = stack.indexOf(type);
    if (cycle >= 0) return { cycle: stack.length - cycle };
    const next = [...stack, type];
    if (type.isUnionOrIntersection())
      return {
        kind: type.isUnion() ? 'union' : 'intersection',
        members: type.types.map(item => stableJSON(visit(item, next))).sort()
      };
    if (type.isLiteral()) return { flags: type.flags, value: type.value };
    if (!(type.flags & ts.TypeFlags.Object)) return { flags: type.flags };
    const ref = /** @type {ts.TypeReference} */ (type);
    const arguments_ = checker.getTypeArguments(ref);
    if (checker.isTupleType(type))
      return {
        tuple: arguments_.map(item => visit(item, next)),
        flags: /** @type {ts.TupleType} */ (ref.target).elementFlags,
        readonly: /** @type {ts.TupleType} */ (ref.target).readonly
      };
    if (checker.isArrayType(type)) return { array: arguments_.map(item => visit(item, next)) };
    const declarations = type.getSymbol()?.getDeclarations() ?? [];
    const objectType = /** @type {ts.ObjectType} */ (type);
    if (
      !(objectType.objectFlags & ts.ObjectFlags.Mapped) &&
      declarations.length &&
      declarations.every(context.dependency)
    )
      return {
        external: type.getSymbol()?.getName(),
        declarations: declarations.map(item => sha256(item.getText())).sort(),
        arguments: arguments_.map(item => visit(item, next))
      };
    const properties = checker.getPropertiesOfType(type).sort((a, b) => a.getName().localeCompare(b.getName(), 'en'));
    if (properties.length > 2048) return unavailable('CLIENT_TYPE_PROPERTY_LIMIT');
    return {
      properties: properties.map(symbol => {
        const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
        const at = declaration ?? context.program.getSourceFiles()[0];
        if (!at) return unavailable('CLIENT_TYPE_DECLARATION_UNAVAILABLE');
        return [
          symbol.getName(),
          Boolean(symbol.flags & ts.SymbolFlags.Optional),
          !!declaration && Boolean(ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Readonly),
          visit(checker.getTypeOfSymbolAtLocation(symbol, at), next)
        ];
      }),
      indices: checker
        .getIndexInfosOfType(type)
        .map(index => [visit(index.keyType, next), visit(index.type, next), index.isReadonly]),
      calls: checker.getSignaturesOfType(type, ts.SignatureKind.Call).map(signature => {
        if (signature.typeParameters?.length) return unavailable('CLIENT_TYPE_GENERIC_UNPROVED');
        return {
          parameters: signature.parameters.map(symbol =>
            visit(
              checker.getTypeOfSymbolAtLocation(
                symbol,
                symbol.valueDeclaration ??
                  symbol.declarations?.[0] ??
                  unavailable('CLIENT_TYPE_DECLARATION_UNAVAILABLE')
              ),
              next
            )
          ),
          return: visit(checker.getReturnTypeOfSignature(signature), next)
        };
      })
    };
  };
  /** @type {Map<ts.Type,string>} */
  const cache = new Map();
  const fingerprint = (/** @type {ts.Type} */ type) => {
    if (!cache.has(type)) {
      currentReferences = new Set();
      cache.set(type, sha256(stableJSON(visit(type, []))));
      references.set(type, currentReferences);
    }
    return cache.get(type) ?? unavailable('CLIENT_TYPE_GRAPH_LIMIT');
  };
  fingerprint.references = (/** @type {ts.Type} */ type) => {
    fingerprint(type);
    return references.get(type) ?? new Set();
  };
  return fingerprint;
}
