export const capabilityCases = [
  { mask: null, mode: 'all', positive: true },
  ...[
    'fetch',
    'Request',
    'Response',
    'Headers',
    'URL',
    'URLSearchParams',
    'AbortController',
    'AbortSignal',
    'TextEncoder',
    'structuredClone',
    'Blob',
    'FormData',
    'crypto',
    'crypto.randomUUID'
  ].map(mask => ({ mask, mode: 'http', positive: false })),
  ...['ReadableStream', 'ReadableStream.prototype.getReader', 'TextDecoder', 'TextDecoder.prototype.decode'].map(
    mask => ({ mask, mode: 'sse', positive: false })
  ),
  { mask: 'WebSocket', mode: 'ws', positive: false },
  ...['EventSource', 'AbortSignal.any', 'Promise.withResolvers'].map(mask => ({ mask, mode: 'all', positive: true }))
];

export function capabilityPassed(spec, observation) {
  const expectedPhase = spec.mode === 'http' ? 'init' : spec.mode === 'sse' ? 'sse-create' : 'ws-create';
  return Boolean(
    spec.positive
      ? observation.ok
      : !observation.ok &&
          observation.phase === expectedPhase &&
          observation.error?.api &&
          observation.error.kind === 'config' &&
          observation.error.code === 'API_CAPABILITY_MISSING' &&
          observation.metrics.credentials === 0 &&
          observation.metrics.fetches === 0 &&
          observation.metrics.sockets === 0 &&
          (spec.mode === 'http' || observation.healthyHttp)
  );
}
