import type { NdsRequestConfig, OriginConfig } from './types.js';
import { RequestInitializationError } from './errors.js';
export function validateOrigins(config: NdsRequestConfig): Map<string, Readonly<OriginConfig>> {
  if (!config || !Array.isArray(config.origins) || config.origins.length === 0)
    throw new RequestInitializationError('origins must contain at least one API origin');
  const result = new Map<string, Readonly<OriginConfig>>();
  const keys = new Set<string>();
  for (const origin of config.origins) {
    if (!origin || typeof origin.tag !== 'string' || !origin.tag.trim())
      throw new RequestInitializationError('origin.tag is required');
    let url: URL;
    try {
      url = new URL(origin.baseURL);
    } catch {
      throw new RequestInitializationError(`Invalid baseURL for origin ${origin.tag}`);
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
      throw new RequestInitializationError(`Invalid baseURL for origin ${origin.tag}`);
    if (origin.concurrency !== undefined && (!Number.isInteger(origin.concurrency) || origin.concurrency < 1))
      throw new RequestInitializationError(`Invalid concurrency for origin ${origin.tag}`);
    if (origin.timeout !== undefined && (!Number.isFinite(origin.timeout) || origin.timeout <= 0))
      throw new RequestInitializationError(`Invalid timeout for origin ${origin.tag}`);
    for (const key of new Set([origin.tag, ...(origin.name ? [origin.name] : []), ...(origin.aliases ?? [])])) {
      if (!key.trim() || keys.has(key)) throw new RequestInitializationError(`Duplicate or empty origin alias: ${key}`);
      keys.add(key);
    }
    const copy = Object.freeze({
      ...origin,
      headers: new Headers(origin.headers),
      ...(origin.retry
        ? {
            retry: Object.freeze({
              ...origin.retry,
              ...(origin.retry.methods ? { methods: [...origin.retry.methods] } : {})
            })
          }
        : {}),
      ...(origin.aliases ? { aliases: Object.freeze([...origin.aliases]) } : {})
    });
    result.set(origin.tag, copy);
  }
  return result;
}
