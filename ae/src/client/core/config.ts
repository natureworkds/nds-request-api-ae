import type { NdsRequestConfig, OriginConfig, SseResourceLimits, WsResourceLimits } from './types.js';
import { checkKeys, configError, positive, record } from './guards.js';
import { copyProvider, validateProvider, validateAuthOptions, validateRequirement } from './auth-config.js';

// Finite candidate defaults. DEV-16 calibrates these; they are not a heap guarantee.
export const candidateProfile = Object.freeze({
  calls: 512,
  originCalls: 128,
  concurrency: 8,
  queueMs: 15000,
  timeoutMs: 30000,
  sharedWork: 8,
  authContexts: 64,
  connections: 16,
  consumers: 64,
  consumersPerConnection: 16,
  bytes: 33554432,
  messages: 128,
  consumerBytes: 1048576,
  messageBytes: 262144,
  lineBytes: 65536,
  stallMs: 30000,
  sendBytes: 1048576
});

export function receiveLimits(sse: boolean, ...layers: (SseResourceLimits | WsResourceLimits | undefined)[]) {
  const merged = Object.assign({}, ...layers);
  checkKeys(merged, [
    'maxMessages',
    'maxBufferedBytes',
    'maxMessageBytes',
    'maxConsumerStallMs',
    ...(sse ? ['maxLineBytes'] : ['maxSendBufferedBytes'])
  ]);
  const result = {
    maxMessages: positive(merged.maxMessages, candidateProfile.messages, 'maxMessages'),
    maxBufferedBytes: positive(merged.maxBufferedBytes, candidateProfile.consumerBytes, 'maxBufferedBytes'),
    maxMessageBytes: positive(merged.maxMessageBytes, candidateProfile.messageBytes, 'maxMessageBytes'),
    maxConsumerStallMs: positive(merged.maxConsumerStallMs, candidateProfile.stallMs, 'maxConsumerStallMs'),
    maxLineBytes: positive(merged.maxLineBytes, candidateProfile.lineBytes, 'maxLineBytes'),
    maxSendBufferedBytes: positive(merged.maxSendBufferedBytes, candidateProfile.sendBytes, 'maxSendBufferedBytes')
  };
  if (result.maxMessageBytes > result.maxBufferedBytes || (sse && result.maxLineBytes > result.maxMessageBytes))
    configError('Inconsistent message and buffer limits');
  return Object.freeze(result);
}
export function validateConfig(input: NdsRequestConfig): NdsRequestConfig {
  if (!input || !Array.isArray(input.origins) || !input.origins.length) configError('At least one origin is required');
  checkKeys(input, ['origins', 'auth', 'responsePolicies', 'resources']);
  const tags = new Set<string>();
  const auth = input.auth;
  validateAuthOptions(auth);
  if (auth) checkKeys(auth, ['provider', 'inheritOrigins', 'providers', 'fallback', 'adapters', 'recovery']);
  if (input.resources) checkKeys(input.resources, ['http', 'streams', 'sharedWork', 'auth']);
  if (input.resources?.http) checkKeys(input.resources.http, ['maxOutstanding', 'queue']);
  if (input.resources?.http?.queue) checkKeys(input.resources.http.queue, ['maxOutstanding', 'maxQueueWaitMs']);
  if (input.resources?.sharedWork) checkKeys(input.resources.sharedWork, ['maxOutstanding']);
  if (input.resources?.auth) checkKeys(input.resources.auth, ['maxContexts']);
  if (input.resources?.streams)
    checkKeys(input.resources.streams, [
      'maxConnections',
      'maxConsumersPerConnection',
      'maxConsumers',
      'maxBufferedBytes',
      'sse',
      'websocket'
    ]);
  const globalProvider = auth?.provider ? copyProvider(auth.provider) : undefined;
  const providers = Object.fromEntries(
    Object.entries(auth?.providers ?? {}).map(([name, entry]) => {
      if (!name || !Array.isArray(entry.allowOrigins) || !entry.allowOrigins.length)
        configError('Named provider needs allowed origins');
      return [
        name,
        Object.freeze({ provider: copyProvider(entry.provider), allowOrigins: Object.freeze([...entry.allowOrigins]) })
      ];
    })
  );
  const total = positive(input.resources?.http?.maxOutstanding, candidateProfile.calls, 'http.maxOutstanding');
  const origins = input.origins.map((origin): OriginConfig => {
    if (!origin || typeof origin.tag !== 'string' || !origin.tag || tags.has(origin.tag))
      configError('Origin tags must be nonempty and unique');
    tags.add(origin.tag);
    checkKeys(origin, [
      'tag',
      'baseURL',
      'wsBaseURL',
      'auth',
      'credentials',
      'concurrency',
      'timeoutMs',
      'retry',
      'queue',
      'streams'
    ]);
    validateBase(origin.baseURL, false);
    if (origin.wsBaseURL !== undefined) validateBase(origin.wsBaseURL, true);
    if (origin.queue) checkKeys(origin.queue, ['maxOutstanding', 'maxQueueWaitMs']);
    if (origin.streams) checkKeys(origin.streams, ['sse', 'websocket']);
    if (origin.auth !== undefined && origin.auth !== 'none') {
      if (!record(origin.auth)) configError('Invalid origin authentication configuration');
      checkKeys(origin.auth, ['provider', 'fallback', 'allowQueryApiKey']);
      if (origin.auth.fallback !== undefined && origin.auth.fallback !== 'none')
        validateRequirement(origin.auth.fallback);
      if (origin.auth.allowQueryApiKey !== undefined && typeof origin.auth.allowQueryApiKey !== 'boolean')
        configError('allowQueryApiKey must be boolean');
      if (
        origin.auth.provider !== undefined &&
        origin.auth.provider !== false &&
        typeof origin.auth.provider !== 'string'
      )
        validateProvider(origin.auth.provider);
      if (origin.auth.provider === '') configError('Empty named provider');
    }
    const concurrency = positive(origin.concurrency, candidateProfile.concurrency, 'concurrency');
    const queue = {
      maxOutstanding: positive(
        origin.queue?.maxOutstanding ?? input.resources?.http?.queue?.maxOutstanding,
        Math.min(candidateProfile.originCalls, total),
        'origin.queue.maxOutstanding'
      ),
      maxQueueWaitMs: positive(
        origin.queue?.maxQueueWaitMs ?? input.resources?.http?.queue?.maxQueueWaitMs,
        candidateProfile.queueMs,
        'queue.maxQueueWaitMs'
      )
    };
    if (queue.maxOutstanding < concurrency || queue.maxOutstanding > total)
      configError('Origin capacity must contain concurrency and fit the instance');
    if (origin.credentials !== undefined && !['include', 'omit', 'same-origin'].includes(origin.credentials))
      configError('Invalid credentials mode');
    if (origin.auth && origin.auth !== 'none' && typeof origin.auth.provider === 'string') {
      const name = origin.auth.provider;
      if (!Object.hasOwn(providers, name)) configError('Unknown origin provider', 'AUTH_PROVIDER_MISSING');
      if (!providers[name]!.allowOrigins.includes(origin.tag))
        configError('Origin provider is not authorized', 'AUTH_ORIGIN_NOT_ALLOWED');
    }
    if (origin.retry) validateRetry(origin.retry);
    receiveLimits(true, input.resources?.streams?.sse, origin.streams?.sse);
    receiveLimits(false, input.resources?.streams?.websocket, origin.streams?.websocket);
    return Object.freeze({
      ...origin,
      timeoutMs: positive(origin.timeoutMs, candidateProfile.timeoutMs, 'timeoutMs'),
      concurrency,
      queue: Object.freeze(queue),
      ...(origin.auth && origin.auth !== 'none'
        ? {
            auth: Object.freeze({
              ...origin.auth,
              ...(origin.auth.provider && typeof origin.auth.provider === 'object'
                ? { provider: copyProvider(origin.auth.provider) }
                : {})
            })
          }
        : {})
    });
  });
  for (const tag of [...(auth?.inheritOrigins ?? []), ...Object.values(providers).flatMap(x => x.allowOrigins)])
    if (!tags.has(tag)) configError('Authentication allows an unconfigured origin', 'AUTH_ORIGIN_NOT_ALLOWED');
  if (globalProvider && !auth?.inheritOrigins?.length)
    configError('Global provider requires inheritOrigins', 'AUTH_ORIGIN_NOT_ALLOWED');
  const stream = input.resources?.streams;
  const consumers = positive(stream?.maxConsumers, candidateProfile.consumers, 'maxConsumers');
  if (
    positive(stream?.maxConsumersPerConnection, candidateProfile.consumersPerConnection, 'maxConsumersPerConnection') >
    consumers
  )
    configError('Per-connection consumer limit exceeds instance limit');
  positive(stream?.maxConnections, candidateProfile.connections, 'maxConnections');
  positive(stream?.maxBufferedBytes, candidateProfile.bytes, 'streams.maxBufferedBytes');
  positive(input.resources?.sharedWork?.maxOutstanding, candidateProfile.sharedWork, 'sharedWork.maxOutstanding');
  positive(input.resources?.auth?.maxContexts, candidateProfile.authContexts, 'auth.maxContexts');
  if (auth?.recovery) {
    positive(auth.recovery.timeoutMs, candidateProfile.timeoutMs, 'auth.recovery.timeoutMs');
    if (typeof auth.recovery.refresh !== 'function') configError('Invalid refresh callback');
  }
  const adapters = auth?.adapters ?? [];
  if (
    new Set(adapters.map(x => x.id)).size !== adapters.length ||
    adapters.some(x => !x.id || typeof x.supports !== 'function' || typeof x.encode !== 'function')
  )
    configError('Invalid authentication adapters');
  return fixed({
    ...input,
    origins: Object.freeze(origins),
    ...(auth
      ? {
          auth: Object.freeze({
            ...auth,
            ...(globalProvider ? { provider: globalProvider } : {}),
            providers: Object.freeze(providers),
            ...(auth.inheritOrigins ? { inheritOrigins: Object.freeze([...auth.inheritOrigins]) } : {}),
            adapters: adapters.map(adapter => ({
              id: adapter.id,
              supports: adapter.supports.bind(adapter),
              encode: adapter.encode.bind(adapter)
            })),
            ...(auth.recovery
              ? {
                  recovery: {
                    ...auth.recovery,
                    refresh: auth.recovery.refresh.bind(auth.recovery),
                    ...(auth.recovery.replay ? { replay: auth.recovery.replay.bind(auth.recovery) } : {}),
                    ...(auth.recovery.onFailure ? { onFailure: auth.recovery.onFailure.bind(auth.recovery) } : {})
                  }
                }
              : {})
          })
        }
      : {})
  });
}
export function validateRetry(value: {
  readonly limit: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}): void {
  if (!Number.isSafeInteger(value.limit) || value.limit < 0)
    configError('Retry limit must be a nonnegative safe integer');
  positive(value.baseDelayMs, 250, 'retry.baseDelayMs');
  positive(value.maxDelayMs, 3000, 'retry.maxDelayMs');
}
function fixed<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(fixed)) as T;
  if (value && typeof value === 'object')
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fixed(item)]))) as T;
  return value;
}
function validateBase(value: string, websocket: boolean): void {
  if (typeof value !== 'string' || !value || value.startsWith('//')) configError('Invalid base URL');
  let parsed: URL;
  try {
    parsed = new URL(value, 'https://nds.invalid');
  } catch {
    configError('Invalid base URL');
  }
  if (
    !(websocket ? ['ws:', 'wss:', 'http:', 'https:'] : ['http:', 'https:']).includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  )
    configError('Base URL contains unsupported credentials, query or fragment');
}
