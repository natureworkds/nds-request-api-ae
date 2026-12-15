import ts from 'typescript';
import { indexedType } from './client-type-surface.js';
/** HTTP-only response/status/error facets; protocol-neutral checks stay in the orchestrator.
 * @param {ReturnType<import('./client-type-program.js').clientTypeProgram>} context
 * @param {Extract<import('./client-type-types.js').OperationSurface,{kind:'http'}>} a
 * @param {Extract<import('./client-type-types.js').OperationSurface,{kind:'http'}>} b
 * @param {string} oldFile @param {string} nextFile @param {string} oldName @param {string} newName
 * @param {import('./client-type-types.js').CompareTypes} compare
 * @param {import('./client-type-types.js').MakeTypeFact} make
 * @param {ReturnType<import('./client-type-probes.js').consumerProbes>} probes
 * @param {import('./client-type-types.js').ClientTypeFact[]} facts
 */
export function compareHttp(context, a, b, oldFile, nextFile, oldName, newName, compare, make, probes, facts) {
  const checker = context.checker;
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
    probes.output(oldFile, nextFile, oldName, newName, value, selector, fact);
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
    probes.output(oldFile, nextFile, oldName, newName, previous, 'error:' + status, errors);
  }
  // The predicate accepts keyof E. Losing an old status invalidates an actual old isError(error,status) call.
  if (aStatuses.some(status => !bStatuses.includes(status))) {
    if (!facts.includes(errors)) facts.push(errors);
    errors.severity = 'BREAKING';
    errors.compatibility = 'breaking';
    errors.reasonCode = 'ERROR_GUARD_STATUS_REMOVED';
  }
}
