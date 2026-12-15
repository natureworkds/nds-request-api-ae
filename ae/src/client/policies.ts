import type { BusinessResponsePolicyOptions, ResponsePolicy, ResponseDecision } from './policy-types.js';
import { configError } from './core/foundation/guards.js';
export type * from './policy-types.js';

export function pointerTokens(pointer: string): readonly string[] {
  if (typeof pointer !== 'string' || (pointer !== '' && !pointer.startsWith('/')) || /~(?![01])/u.test(pointer))
    configError('Invalid JSON Pointer', 'API_RESPONSE_POLICY_INVALID');
  return pointer === ''
    ? []
    : pointer
        .slice(1)
        .split('/')
        .map(value => value.replace(/~1/g, '/').replace(/~0/g, '~'));
}
function lookup(value: unknown, tokens: readonly string[]): unknown {
  for (const token of tokens) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, token)) return undefined;
    value = Reflect.get(value, token);
  }
  return value;
}
export function createBusinessResponsePolicy(options: BusinessResponsePolicyOptions): ResponsePolicy {
  const code = pointerTokens(options.code);
  const message = options.message === undefined ? undefined : pointerTokens(options.message);
  if (
    !Array.isArray(options.success) ||
    !options.success.length ||
    options.success.some(value => !['string', 'number'].includes(typeof value))
  )
    configError('Business policy requires explicit success codes', 'API_RESPONSE_POLICY_INVALID');
  const success = [...options.success];
  const auth = Object.entries(options.auth ?? {}).map(([reason, values]) => {
    if (!['expired', 'rejected', 'forbidden'].includes(reason) || !Array.isArray(values))
      configError('Invalid auth code mapping', 'API_RESPONSE_POLICY_INVALID');
    return [reason, [...values]] as const;
  });
  return context => {
    if (context.decodedAs !== 'json') return { kind: 'pass' };
    const value = lookup(context.body, code);
    if (typeof value !== 'string' && typeof value !== 'number')
      return { kind: 'invalid', message: 'Business response code is missing or malformed' };
    const text = message ? lookup(context.body, message) : undefined;
    const detail = typeof text === 'string' ? { message: text } : {};
    for (const [reason, values] of auth)
      if (values.some(entry => Object.is(entry, value)))
        return { kind: 'auth', reason, code: value, ...detail } as ResponseDecision;
    if (context.status < 200 || context.status >= 300 || success.some(entry => Object.is(entry, value)))
      return { kind: 'pass' };
    return { kind: 'business', code: value, ...detail };
  };
}
