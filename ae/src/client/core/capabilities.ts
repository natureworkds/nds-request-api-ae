import { ApiConfigError } from '../errors.js';
import type { ApiErrorContext } from './error-types.js';

/** Required by the complete HTTP surface, including body snapshots and host policy copies. */
export function assertCapabilities(
  transport: 'http' | 'sse' | 'websocket',
  context: ApiErrorContext = { phase: 'init', transport }
): void {
  if (typeof window === 'undefined')
    throw new ApiConfigError('Request runtime is client-only; initialize it in browser boot', {
      errorCode: 'API_PLATFORM_UNSUPPORTED',
      context
    });
  const required: readonly (readonly [string, unknown])[] = [
    ['fetch', globalThis.fetch],
    ['Request', globalThis.Request],
    ['Response', globalThis.Response],
    ['Headers', globalThis.Headers],
    ['URL', globalThis.URL],
    ['URLSearchParams', globalThis.URLSearchParams],
    ['AbortController', globalThis.AbortController],
    ['AbortSignal', globalThis.AbortSignal],
    ['TextEncoder', globalThis.TextEncoder],
    ['structuredClone', globalThis.structuredClone],
    ['Blob', globalThis.Blob],
    ['FormData', globalThis.FormData],
    ['crypto.randomUUID', globalThis.crypto?.randomUUID],
    ...(transport === 'sse'
      ? ([
          ['ReadableStream', globalThis.ReadableStream],
          ['ReadableStream.prototype.getReader', globalThis.ReadableStream?.prototype?.getReader],
          ['TextDecoder', globalThis.TextDecoder],
          ['TextDecoder.prototype.decode', globalThis.TextDecoder?.prototype?.decode]
        ] as const)
      : []),
    ...(transport === 'websocket' ? ([['WebSocket', globalThis.WebSocket]] as const) : [])
  ];
  const missing = required.filter(([, value]) => typeof value !== 'function').map(([name]) => name);
  if (missing.length)
    throw new ApiConfigError(
      `Missing ${transport} capabilities: ${missing.join(', ')}. Check the browser or host polyfills.`,
      {
        errorCode: 'API_CAPABILITY_MISSING',
        context
      }
    );
}
