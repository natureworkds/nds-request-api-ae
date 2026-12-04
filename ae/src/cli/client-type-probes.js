import ts from 'typescript';
import { symbolType } from './client-type-surface.js';
import { unavailable } from './client-type-program.js';
/** Targeted before/after real TypeScript consumers cover assignability's literal/readonly blind spots.
 * Import only actual generated names, never hand-write DTOs or replace their generics with any.
 * @param {ReturnType<import('./client-type-program.js').clientTypeProgram>} context
 */
export function consumerProbes(context) {
  const lines = [
    "import type { GeneratedOperation, GeneratedStreamOperation } from 'quasar-app-extension-nds-request-api/generated';",
    'type Args<T> = T extends GeneratedOperation<infer P, infer S, infer E> ? P : T extends GeneratedStreamOperation<infer P,infer E> ? P : never;',
    'type Success<T> = T extends GeneratedOperation<infer P, infer S, infer E> ? S : never;',
    'type Errors<T> = T extends GeneratedOperation<infer P, infer S, infer E> ? E : never;',
    'type Event<T> = T extends GeneratedStreamOperation<infer P,infer E> ? E : never;'
  ];
  let sequence = 0;
  /** @type {{before:number,after:number,fact:import('./client-type-types.js').ClientTypeFact}[]} */
  const probes = [];
  /** @param {string} before @param {string} after @param {import('./client-type-types.js').ClientTypeFact} fact */
  const add = (before, after, fact) => {
    if (probes.length >= 8192) unavailable('CLIENT_TYPE_PROBE_LIMIT');
    lines.push(before, after);
    probes.push({ before: lines.length - 1, after: lines.length, fact });
  };
  /** @param {string} file @param {string} name @param {'before'|'after'} side */
  const imported = (file, name, side) => `import('./${side}/${file.replace(/\.ts$/u, '')}').${name}`;
  /** @param {ts.Type} type @param {string} before @param {string} after @param {string} expected @param {ts.Type[]} seen @param {import('./client-type-types.js').ClientTypeFact} fact @param {string[]} [memberPath] @param {boolean} [writes] */
  const visit = (type, before, after, expected, seen, fact, memberPath = [], writes = true) => {
    type = context.checker.getNonNullableType(type);
    if (seen.includes(type)) return;
    if (seen.length >= 16) unavailable('CLIENT_TYPE_PROBE_DEPTH_LIMIT');
    if (!(type.flags & ts.TypeFlags.Object)) return;
    for (const property of context.checker.getPropertiesOfType(type)) {
      if (property.getName().startsWith('__@')) continue;
      const key = JSON.stringify(property.getName());
      const a = `${before}![${key}]`,
        b = `${after}![${key}]`,
        target = `NonNullable<${expected}>[${key}]`;
      add(`${a} satisfies ${target};`, `${b} satisfies ${target};`, {
        ...fact,
        probeMemberPath: [...memberPath, property.getName()],
        reasonCode: 'PUBLIC_PROPERTY_READ_REJECTED'
      });
      if (writes)
        add(`${a} = ${a};`, `${b} = ${a};`, {
          ...fact,
          probeMemberPath: [...memberPath, property.getName()],
          reasonCode: 'PUBLIC_PROPERTY_WRITE_REJECTED'
        });
      visit(
        symbolType(context, property),
        a,
        b,
        target,
        [...seen, type],
        fact,
        [...memberPath, property.getName()],
        writes
      );
    }
    const item = context.checker.getIndexTypeOfType(type, ts.IndexKind.Number);
    if (item) {
      const a = `${before}![0]`,
        b = `${after}![0]`,
        target = `NonNullable<${expected}>[number]`;
      if (writes)
        add(`${a} = ${a};`, `${b} = ${a};`, {
          ...fact,
          probeMemberPath: [...memberPath, '0'],
          reasonCode: 'PUBLIC_INDEX_WRITE_REJECTED'
        });
      visit(item, a, b, target, [...seen, type], fact, [...memberPath, '0'], writes);
    }
  };
  return {
    /** @param {string} oldFile @param {string} newFile @param {string} name @param {ts.Type} oldType @param {import('./client-type-types.js').ClientTypeFact} fact */
    value(oldFile, newFile, name, oldType, fact) {
      const index = sequence++;
      lines.push(
        `declare const oldValue${index}: typeof ${imported(oldFile, name, 'before')};`,
        `declare const newValue${index}: typeof ${imported(newFile, name, 'after')};`
      );
      add(
        `oldValue${index} satisfies typeof oldValue${index};`,
        `newValue${index} satisfies typeof oldValue${index};`,
        {
          ...fact,
          reasonCode: 'OLD_VALUE_READ_REJECTED'
        }
      );
      visit(oldType, `oldValue${index}`, `newValue${index}`, `typeof oldValue${index}`, [], fact, [], false);
    },
    /** @param {string} oldFile @param {string} newFile @param {string} name @param {ts.Type} oldType @param {import('./client-type-types.js').ClientTypeFact} fact */
    model(oldFile, newFile, name, oldType, fact) {
      if (!(oldType.flags & ts.TypeFlags.Object)) return;
      const index = sequence++;
      lines.push(
        `declare let oldModel${index}: ${imported(oldFile, name, 'before')};`,
        `declare let newModel${index}: ${imported(newFile, name, 'after')};`
      );
      visit(oldType, `oldModel${index}`, `newModel${index}`, `typeof oldModel${index}`, [], fact);
    },
    /** @param {string} oldFile @param {string} newFile @param {string} oldName @param {string} newName @param {ts.Type} args @param {import('./client-type-types.js').ClientTypeFact} fact @param {'http'|'sse'} [kind] @param {import('./client-type-types.js').ClientTypeFact} [signature] */
    parameters(oldFile, newFile, oldName, newName, args, fact, kind = 'http', signature) {
      const index = sequence++;
      lines.push(
        `declare const oldOp${index}: typeof ${imported(oldFile, oldName, 'before')};`,
        `declare const newOp${index}: typeof ${imported(newFile, newName, 'after')};`,
        `declare const oldArgs${index}: Args<typeof oldOp${index}>;`
      );
      const oldCall = `oldOp${index}${kind === 'sse' ? '.stream' : ''}`;
      const newCall = `newOp${index}${kind === 'sse' ? '.stream' : ''}`;
      add(`${oldCall}(...oldArgs${index});`, `${newCall}(...oldArgs${index});`, {
        ...fact,
        reasonCode: 'OLD_CALL_REJECTED'
      });
      // Method signatures can be bivariant: compare a real old call as well as assignment.
      if (signature)
        add(`${oldCall}(...oldArgs${index});`, `${newCall}(...oldArgs${index});`, {
          ...signature,
          reasonCode: 'OLD_CALL_REJECTED'
        });
      const parameters = context.checker.getTypeArguments(/** @type {ts.TypeReference} */ (args));
      for (const [slot, type] of parameters.entries()) {
        const apparent = context.checker.getNonNullableType(type);
        if (
          !(apparent.flags & ts.TypeFlags.Object) ||
          context.checker.isArrayType(apparent) ||
          context.checker.isTupleType(apparent)
        )
          continue;
        for (const property of context.checker.getPropertiesOfType(apparent)) {
          if (property.getName().startsWith('__@')) continue;
          const key = JSON.stringify(property.getName());
          const values = parameters
            .map((_, i) =>
              i === slot
                ? `{...oldArgs${index}[${i}], [${key}]: oldArgs${index}[${i}]![${key}]}`
                : `oldArgs${index}[${i}]`
            )
            .join(',');
          add(`${oldCall}(${values});`, `${newCall}(${values});`, {
            ...fact,
            probeMemberPath: [String(slot), property.getName()],
            reasonCode: 'OLD_INPUT_LITERAL_REJECTED'
          });
        }
      }
    },
    /** @param {string} oldFile @param {string} newFile @param {string} oldName @param {string} newName
     * @param {ts.Type} type @param {string} selector @param {import('./client-type-types.js').ClientTypeFact} fact */
    output(oldFile, newFile, oldName, newName, type, selector, fact) {
      const index = sequence++;
      const error = selector.startsWith('error:');
      const field = error ? selector.slice(6) : JSON.stringify(selector);
      const helper = error ? 'Errors' : 'Success';
      lines.push(
        `declare let oldOutput${index}: ${helper}<typeof ${imported(oldFile, oldName, 'before')}>[${field}];`,
        `declare let newOutput${index}: ${helper}<typeof ${imported(newFile, newName, 'after')}>[${field}];`
      );
      visit(type, `oldOutput${index}`, `newOutput${index}`, `typeof oldOutput${index}`, [], fact);
    },
    /** @param {string} oldFile @param {string} newFile @param {string} oldName @param {string} newName
     * @param {ts.Type} type @param {import('./client-type-types.js').ClientTypeFact} fact */
    streamEvent(oldFile, newFile, oldName, newName, type, fact) {
      const index = sequence++;
      lines.push(
        `declare let oldEvent${index}: Event<typeof ${imported(oldFile, oldName, 'before')}>;`,
        `declare let newEvent${index}: Event<typeof ${imported(newFile, newName, 'after')}>;`
      );
      add(
        `oldEvent${index} satisfies typeof oldEvent${index};`,
        `newEvent${index} satisfies typeof oldEvent${index};`,
        {
          ...fact,
          reasonCode: 'OLD_EVENT_CONSUMER_REJECTED'
        }
      );
      visit(type, `oldEvent${index}`, `newEvent${index}`, `typeof oldEvent${index}`, [], fact);
    },
    finish() {
      if (Buffer.byteLength(lines.join('\n')) > 4 * 1024 * 1024) unavailable('CLIENT_TYPE_PROBE_BYTES_LIMIT');
      const diagnostics = context.probes(lines.join('\n'));
      /** @type {Map<number,number[]>} */
      const errors = new Map();
      for (const diagnostic of diagnostics)
        if (diagnostic.file && diagnostic.start !== undefined) {
          const line = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1;
          errors.set(line, [...(errors.get(line) ?? []), diagnostic.code]);
        }
      const paired = new Set(probes.flatMap(probe => [probe.before, probe.after]));
      if ([...errors.keys()].some(line => !paired.has(line))) unavailable('CLIENT_TYPE_PROBE_DECLARATION_INVALID');
      return probes
        .filter(probe => !errors.has(probe.before) && errors.has(probe.after))
        .map(probe => ({
          ...probe.fact,
          severity: /** @type {const} */ ('BREAKING'),
          compatibility: /** @type {const} */ ('breaking'),
          consumerEvidence: {
            baselineAccepted: /** @type {const} */ (true),
            candidateTsCodes: errors.get(probe.after) ?? [],
            memberPaths: [probe.fact.probeMemberPath ?? []]
          }
        }));
    }
  };
}
