import ts from 'typescript';
import { createTypeShape } from './client-type-shape.js';
import { clientSurface, symbolType, location, indexedType } from './client-type-surface.js';
import { consumerProbes } from './client-type-probes.js';
import { ClientTypeUnavailable } from './client-type-program.js';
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
  /** @param {Fact} base @param {ts.Type|null} before @param {ts.Type|null} after @param {'input'|'output'|'both'} variance */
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
        counts.operations++;
        const symbols = [a.name],
          make = (/** @type {Fact['facet']} */ facet, /** @type {string} */ rule) =>
            base([identity], symbols, facet, rule, a.symbol, b.symbol);
        const args = compare(make('parameters', 'CLIENT_SIGNATURE_CHANGED'), a.args, b.args, 'input');
        probes.parameters(
          oldFile,
          nextFile,
          old.facts.exports[identity].flat,
          next.facts.exports[identity].flat,
          a.args,
          args
        );
        for (const [facet, selector] of /** @type {const} */ ([
          ['default-data', 'data'],
          ['raw-body', 'body']
        ])) {
          const value = indexedType(context, a.success, selector);
          const fact = compare(
            make(facet, 'CLIENT_OUTPUT_CHANGED'),
            value,
            indexedType(context, b.success, selector),
            'output'
          );
          probes.output(
            oldFile,
            nextFile,
            old.facts.exports[identity].flat,
            next.facts.exports[identity].flat,
            value,
            selector,
            fact
          );
        }
        compare(make('full-response', 'CLIENT_OUTPUT_CHANGED'), a.success, b.success, 'output');
        const aStatuses = checker.getPropertiesOfType(a.errors).map(item => item.getName()),
          bStatuses = checker.getPropertiesOfType(b.errors).map(item => item.getName());
        const errors = compare(make('error-model', 'CLIENT_OUTPUT_CHANGED'), a.errors, b.errors, 'output');
        /** @type {Map<ts.Type,Set<ts.Type>>} */
        const checkedErrors = new Map();
        for (const status of aStatuses.filter(status => bStatuses.includes(status))) {
          const previous = indexedType(context, a.errors, status),
            current = indexedType(context, b.errors, status);
          if (checkedErrors.get(previous)?.has(current)) continue;
          const set = checkedErrors.get(previous) ?? new Set();
          set.add(current);
          checkedErrors.set(previous, set);
          probes.output(
            oldFile,
            nextFile,
            old.facts.exports[identity].flat,
            next.facts.exports[identity].flat,
            previous,
            'error:' + status,
            errors
          );
        }
        // The predicate accepts keyof E. Losing an old status invalidates an actual old isError(error,status) call.
        if (aStatuses.some(status => !bStatuses.includes(status))) {
          if (!facts.includes(errors)) facts.push(errors);
          errors.severity = 'BREAKING';
          errors.compatibility = 'breaking';
          errors.reasonCode = 'ERROR_GUARD_STATUS_REMOVED';
        }
        const functionHashA = shape(a.type),
          functionHashB = shape(b.type);
        if (functionHashA !== functionHashB && !checker.isTypeAssignableTo(b.type, a.type)) {
          const signature = make('signature', 'CLIENT_SIGNATURE_CHANGED');
          signature.severity = 'BREAKING';
          signature.compatibility = 'breaking';
          signature.reasonCode = 'TS_FUNCTION_REPLACEMENT_REJECTED';
          signature.evidence = {
            beforeSha256: functionHashA,
            afterSha256: functionHashB,
            oldToNew: checker.isTypeAssignableTo(a.type, b.type),
            newToOld: false
          };
          facts.push(signature);
        }
      }
      for (const name of [...new Set([...old.models.keys(), ...next.models.keys()])].sort()) {
        counts.models++;
        const a = old.models.get(name),
          b = next.models.get(name);
        const previous = a ? checker.getDeclaredTypeOfSymbol(a) : null,
          current = b ? checker.getDeclaredTypeOfSymbol(b) : null;
        const rule = !b ? 'CLIENT_EXPORT_REMOVED' : !a ? 'CLIENT_EXPORT_ADDED' : 'CLIENT_OUTPUT_CHANGED';
        const related = [
          ...new Set(
            [...old.operations, ...next.operations]
              .filter(([, operation]) =>
                [operation.args, operation.success, operation.errors].some(type => {
                  const refs = shape.references(type);
                  return (a && refs.has(a)) || (b && refs.has(b));
                })
              )
              .map(([identity]) => identity)
          )
        ].sort();
        const model = compare(
          base(related, [`${source.before.output}#${name}`], 'public-type', rule, a, b),
          previous,
          current,
          'both'
        );
        if (a && b && previous) probes.model(oldFile, nextFile, name, previous, model);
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
