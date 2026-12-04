import ts from 'typescript';
import { createTypeShape } from './client-type-shape.js';
import { clientSurface, symbolType, location, operationTypes } from './client-type-surface.js';
import { compareHttp } from './client-type-http.js';
import { consumerProbes } from './client-type-probes.js';
import { ClientTypeUnavailable, unavailable } from './client-type-program.js';
/** @typedef {import('./client-type-types.js').ClientTypeFact} Fact */
/** @param {ReturnType<import('./client-type-program.js').clientTypeProgram>} context @param {ts.Type} old @param {ts.Type} next @param {string[]} [path] @param {number} [depth] @returns {string[][]} */
function requiredChanges(context, old, next, path = [], depth = 0) {
  if (depth > 12) return [];
  const checker = context.checker;
  old = checker.getNonNullableType(old);
  next = checker.getNonNullableType(next);
  if (!(old.flags & ts.TypeFlags.Object) || !(next.flags & ts.TypeFlags.Object)) return [];
  const result = [];
  for (const property of checker.getPropertiesOfType(next)) {
    const name = property.getName();
    if (name === 'length' || name.startsWith('__@')) continue;
    const previous = checker.getPropertyOfType(old, name);
    if (!(property.flags & ts.SymbolFlags.Optional) && (!previous || previous.flags & ts.SymbolFlags.Optional))
      result.push([...path, name]);
    else if (previous)
      result.push(
        ...requiredChanges(
          context,
          symbolType(context, previous),
          symbolType(context, property),
          [...path, name],
          depth + 1
        )
      );
    if (result.length > 128) return result.slice(0, 128);
  }
  return result;
}
/** The complete known generated ABI is compared in one checker; unsupported structures retain partial.
 * @param {ReturnType<import('./client-type-program.js').clientTypeProgram>} context
 * @param {import('./client-type-types.js').ClientTypeInput} input
 */
export function compareTypeSurfaces(context, input) {
  const checker = context.checker,
    shape = createTypeShape(context),
    probes = consumerProbes(context);
  /** @type {Fact[]} */
  const facts = [];
  /** @type {Record<string,'complete'|'partial'|'not-compared'>} */
  const sourceStatus = Object.create(null);
  /** @type {import('./client-type-types.js').ClientTypeResult['issues']} */
  const issues = [];
  const counts = { operations: 0, models: 0 };
  /** @type {import('./client-type-types.js').CompareTypes} */
  const compare = (base, before, after, variance) => {
    const beforeHash = before ? shape(before) : null,
      afterHash = after ? shape(after) : null;
    const oldToNew = before && after ? checker.isTypeAssignableTo(before, after) : null;
    const newToOld = before && after ? checker.isTypeAssignableTo(after, before) : null;
    /** @type {Fact} */
    const fact = { ...base, evidence: { beforeSha256: beforeHash, afterSha256: afterHash, oldToNew, newToOld } };
    const breaking =
      before !== null &&
      (after === null || (variance !== 'output' && oldToNew === false) || (variance !== 'input' && newToOld === false));
    if (beforeHash === afterHash && !breaking) return fact;
    fact.severity = breaking ? 'BREAKING' : 'INFO';
    fact.compatibility = breaking ? 'breaking' : 'compatible';
    fact.reasonCode = breaking ? 'TS_ASSIGNMENT_REJECTED' : 'TS_ASSIGNMENT_ACCEPTED';
    if (base.facet === 'parameters' && breaking && before && after) {
      const required = requiredChanges(context, before, after);
      if (required.length) {
        fact.ruleId = 'CLIENT_INPUT_REQUIRED';
        fact.evidence.requiredPaths = required;
      }
    }
    facts.push(fact);
    return fact;
  };
  for (const source of input.sources) {
    sourceStatus[source.id] = source.before ? 'complete' : 'not-compared';
    if (!source.before) continue;
    try {
      const old = clientSurface(context, 'before', source.id, source.before),
        next = clientSurface(context, 'after', source.id, source.after);
      if (
        source.before.output !== source.after.output &&
        !Object.hasOwn(input.after, source.before.output + '/index.ts')
      ) {
        facts.push({
          sourceId: source.id,
          operationKeys: [],
          generatedSymbols: [source.before.output + '/index'],
          facet: 'public-type',
          ruleId: 'CLIENT_EXPORT_REMOVED',
          severity: 'BREAKING',
          compatibility: 'breaking',
          reasonCode: 'SOURCE_ENTRY_PATH_WITHDRAWN',
          before: { file: source.before.output + '/index.ts', line: 1, column: 1 },
          after: null,
          evidence: { beforeSha256: null, afterSha256: null, oldToNew: null, newToOld: null }
        });
      }
      const oldFile = source.before.output + '/' + source.id + '.ts',
        nextFile = source.after.output + '/' + source.id + '.ts';
      /** @param {string[]} keys @param {string[]} symbols @param {Fact['facet']} facet @param {string} ruleId @param {ts.Symbol|undefined} a @param {ts.Symbol|undefined} b @returns {Fact} */
      const base = (keys, symbols, facet, ruleId, a, b) => ({
        sourceId: source.id,
        operationKeys: keys,
        generatedSymbols: symbols.sort(),
        facet,
        ruleId,
        severity: 'REVIEW',
        compatibility: 'unknown',
        reasonCode: 'TS_COMPARISON',
        before: location(context, a),
        after: location(context, b),
        evidence: { beforeSha256: null, afterSha256: null, oldToNew: null, newToOld: null }
      });
      for (const [identity, a] of old.operations) {
        const b = next.operations.get(identity);
        if (!b || a.name !== b.name) continue; // Export withdraw/add handled by formal G names.
        const oldExport = old.facts.exports[identity],
          nextExport = next.facts.exports[identity];
        if (!oldExport || !nextExport) unavailable('CLIENT_TYPE_ENTRY_UNAVAILABLE');
        counts.operations++;
        const symbols = [a.kind === 'sse' ? a.name + '.stream' : a.name],
          make = (/** @type {Fact['facet']} */ facet, /** @type {string} */ rule) =>
            base([identity], symbols, facet, rule, a.symbol, b.symbol);
        if (a.kind !== b.kind) {
          const protocol = compare(make('signature', 'CLIENT_SIGNATURE_CHANGED'), a.type, b.type, 'output');
          protocol.reasonCode = 'OPERATION_PROTOCOL_CHANGED';
          continue;
        }
        const args = compare(make('parameters', 'CLIENT_SIGNATURE_CHANGED'), a.args, b.args, 'input');
        const streamSignature =
          a.kind === 'sse'
            ? {
                ...make('signature', 'CLIENT_SIGNATURE_CHANGED'),
                evidence: {
                  beforeSha256: shape(a.callable),
                  afterSha256: shape(b.callable),
                  oldToNew: checker.isTypeAssignableTo(a.callable, b.callable),
                  newToOld: checker.isTypeAssignableTo(b.callable, a.callable)
                }
              }
            : undefined;
        probes.parameters(oldFile, nextFile, oldExport.flat, nextExport.flat, a.args, args, a.kind, streamSignature);
        if (a.kind === 'http' && b.kind === 'http') {
          compareHttp(context, a, b, oldFile, nextFile, oldExport.flat, nextExport.flat, compare, make, probes, facts);
        } else if (a.kind === 'sse' && b.kind === 'sse') {
          const event = compare(make('stream-event', 'CLIENT_OUTPUT_CHANGED'), a.event, b.event, 'output');
          probes.streamEvent(oldFile, nextFile, oldExport.flat, nextExport.flat, a.event, event);
        }
        const functionHashA = shape(a.callable),
          functionHashB = shape(b.callable);
        if (functionHashA !== functionHashB && !checker.isTypeAssignableTo(b.callable, a.callable)) {
          const signature = make('signature', 'CLIENT_SIGNATURE_CHANGED');
          signature.severity = 'BREAKING';
          signature.compatibility = 'breaking';
          signature.reasonCode = 'TS_FUNCTION_REPLACEMENT_REJECTED';
          signature.evidence = {
            beforeSha256: functionHashA,
            afterSha256: functionHashB,
            oldToNew: checker.isTypeAssignableTo(a.callable, b.callable),
            newToOld: false
          };
          facts.push(signature);
        }
      }
      /** @param {ts.Symbol|undefined} a @param {ts.Symbol|undefined} b */
      const related = (a, b) =>
        [
          ...new Set(
            [...old.operations, ...next.operations]
              .filter(([, operation]) =>
                operationTypes(operation).some(type => {
                  const refs = shape.references(type);
                  return (a && refs.has(a)) || (b && refs.has(b));
                })
              )
              .map(([identity]) => identity)
          )
        ].sort();
      for (const name of [...new Set([...old.models.keys(), ...next.models.keys()])].sort()) {
        counts.models++;
        const a = old.models.get(name),
          b = next.models.get(name);
        const previous = a ? checker.getDeclaredTypeOfSymbol(a) : null,
          current = b ? checker.getDeclaredTypeOfSymbol(b) : null;
        const rule = !b ? 'CLIENT_EXPORT_REMOVED' : !a ? 'CLIENT_EXPORT_ADDED' : 'CLIENT_OUTPUT_CHANGED';
        const model = compare(
          base(related(a, b), [`${source.before.output}#${name}`], 'public-type', rule, a, b),
          previous,
          current,
          'both'
        );
        if (a && b && previous) probes.model(oldFile, nextFile, name, previous, model);
      }
      for (const name of [...new Set([...old.values.keys(), ...next.values.keys()])].sort()) {
        const a = old.values.get(name),
          b = next.values.get(name);
        const previous = a ? symbolType(context, a) : null,
          current = b ? symbolType(context, b) : null;
        const rule = !b ? 'CLIENT_EXPORT_REMOVED' : !a ? 'CLIENT_EXPORT_ADDED' : 'CLIENT_OUTPUT_CHANGED';
        // Consumers read the exported value; adding members does not require them to construct a larger object.
        const value = compare(
          base(related(a, b), [`${source.before.output}#${name}`], 'public-value', rule, a, b),
          previous,
          current,
          'output'
        );
        if (a && b && previous) probes.value(oldFile, nextFile, name, previous, value);
      }
      if (source.before.origin !== source.after.origin)
        facts.push({
          ...base([...old.operations.keys()].sort(), [], 'binding', 'CLIENT_BINDING_CHANGED', undefined, undefined),
          reasonCode: 'SOURCE_ORIGIN_CHANGED'
        });
    } catch (error) {
      sourceStatus[source.id] = 'partial';
      issues.push({
        sourceId: source.id,
        code: error instanceof ClientTypeUnavailable ? error.message : 'CLIENT_TYPE_STRUCTURE_UNAVAILABLE',
        message: '此source类型结构或分析预算未完成；保留已有事实，不证明其余兼容。'
      });
    }
  }
  try {
    facts.push(...probes.finish());
  } catch (error) {
    for (const source of input.sources)
      if (sourceStatus[source.id] !== 'not-compared') sourceStatus[source.id] = 'partial';
    issues.push({
      code: error instanceof ClientTypeUnavailable ? error.message : 'CLIENT_TYPE_PROBES_UNAVAILABLE',
      message: '附加真实类型消费检查未完成，不以可赋值性代替全部调用规则。'
    });
  }
  return { facts, sourceStatus, counts, issues };
}
