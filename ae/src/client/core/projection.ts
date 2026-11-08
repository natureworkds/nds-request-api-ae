import type { ProjectionGuard, ProjectionPlan } from './projection-types.js';
/** Only the selected paths are checked. Union guards reject only when all branches fail. */
function accepts(value: unknown, present: boolean, guard: ProjectionGuard): boolean {
  if (!present || value === undefined) return guard.optional;
  if (value === null) return guard.nullable;
  if (!guard.nonNull) return false;
  if (!guard.children?.length) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  return guard.children.every(([key, alternatives]) => {
    const own = Object.hasOwn(value, key);
    const descriptor = own ? Object.getOwnPropertyDescriptor(value, key) : undefined;
    if (descriptor && !('value' in descriptor)) return false;
    return alternatives.some(child => accepts(descriptor?.value, own, child));
  });
}
function read(value: unknown, path: readonly string[]): unknown {
  for (const key of path) {
    if (value === null || value === undefined) return value;
    if (typeof value !== 'object' || !Object.hasOwn(value, key)) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !('value' in descriptor)) throw new Error('Projection accessor is unavailable');
    value = descriptor.value;
  }
  return value;
}
export function projectResponse(body: unknown, plan: ProjectionPlan): unknown {
  if (!plan.branches.some(guard => accepts(body, true, guard)))
    throw new Error('Response violates selected projection paths');
  if (body === null || body === undefined) return body;
  if (plan.selector.kind === 'path') return read(body, plan.selector.path);
  const result: Record<string, unknown> = {};
  for (const [name, path] of plan.selector.fields)
    Object.defineProperty(result, name, {
      value: read(body, path),
      enumerable: true,
      writable: true,
      configurable: true
    });
  return result;
}
