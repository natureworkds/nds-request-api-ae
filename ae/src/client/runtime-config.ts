import { validateOrigins } from './core/config.js';
import { RequestInitializationError } from './core/errors.js';
import type { NdsRequestConfig, OriginConfig, RetryOptions } from './core/types.js';
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function invalid(field: string): never {
  throw new RequestInitializationError(`Invalid runtime config field: ${field}`);
}
function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'string' && value.trim() ? value : invalid(field);
}
function optionalNumber(value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'number' && Number.isFinite(value) ? value : invalid(field);
}
function strings(value: unknown, field: string): readonly string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) invalid(field);
  return Object.freeze([...value] as string[]);
}
/** Runtime files carry data only. Host-owned functions and hooks are injected separately. */
export function parseRuntimeConfig(value: unknown): NdsRequestConfig {
  if (!object(value) || !Array.isArray(value.origins)) invalid('origins');
  const origins: OriginConfig[] = value.origins.map((item: unknown, index: number) => {
    const field = `origins[${index}]`;
    if (!object(item)) invalid(field);
    const tag = optionalString(item.tag, field + '.tag') ?? invalid(field + '.tag');
    const baseURL = optionalString(item.baseURL, field + '.baseURL') ?? invalid(field + '.baseURL');
    const origin: OriginConfig = { tag, baseURL };
    for (const key of ['name', 'scheme', 'defaultInterface'] as const) {
      const parsed = optionalString(item[key], field + '.' + key);
      if (parsed !== undefined) origin[key] = parsed;
    }
    for (const key of ['timeout', 'concurrency'] as const) {
      const parsed = optionalNumber(item[key], field + '.' + key);
      if (parsed !== undefined) origin[key] = parsed;
    }
    if (item.aliases !== undefined) origin.aliases = strings(item.aliases, field + '.aliases');
    if (item.successCode !== undefined) {
      if (typeof item.successCode !== 'string' && typeof item.successCode !== 'number') invalid(field + '.successCode');
      origin.successCode = item.successCode;
    }
    if (item.retry !== undefined) {
      if (!object(item.retry)) invalid(field + '.retry');
      const retry: RetryOptions = {};
      for (const key of ['limit', 'delay'] as const) {
        const parsed = optionalNumber(item.retry[key], field + '.retry.' + key);
        if (parsed !== undefined) {
          if (parsed < 0 || (key === 'limit' && !Number.isInteger(parsed))) invalid(field + '.retry.' + key);
          retry[key] = parsed;
        }
      }
      if (item.retry.methods !== undefined) retry.methods = strings(item.retry.methods, field + '.retry.methods');
      origin.retry = Object.freeze(retry);
    }
    return Object.freeze(origin);
  });
  const defaultOrigin = optionalString(value.defaultOrigin, 'defaultOrigin');
  const config: NdsRequestConfig = {
    origins: Object.freeze(origins),
    ...(defaultOrigin ? { defaultOrigin } : {})
  };
  const validated = validateOrigins(config);
  if (
    defaultOrigin &&
    ![...validated.values()].some(
      origin => origin.tag === defaultOrigin || origin.name === defaultOrigin || origin.aliases?.includes(defaultOrigin)
    )
  )
    invalid('defaultOrigin');
  return Object.freeze(config);
}
