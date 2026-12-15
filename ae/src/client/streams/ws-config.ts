import type { RuntimeState } from '../core/state.js';
import type { WsOptions } from '../stream-types.js';
import { ApiConfigError } from '../errors.js';
import { originFor } from '../core/state.js';
import { receiveLimits, validateRetry } from '../core/config/config.js';
import { checkKeys, positive, record, configError } from '../core/foundation/guards.js';
import { validateRequestAuth } from '../core/config/auth-config.js';
import { requestURL } from '../core/foundation/url.js';
import { assertCapabilities } from '../core/capabilities.js';

/** Validate all protocol input before registration, credentials or a native constructor. */
export function wsConfig<R, S>(state: RuntimeState, provided: WsOptions<R, S>) {
  assertCapabilities('websocket', { phase: 'handshake', transport: 'websocket', instanceId: state.id });
  const context = {
    instanceId: state.id,
    phase: 'handshake' as const,
    transport: 'websocket' as const,
    connectionId: `ws-${crypto.randomUUID()}`
  };
  if (!record(provided)) configError('WS options are required', 'API_CONFIG_INVALID', context);
  checkKeys(
    provided,
    ['origin', 'path', 'ticket', 'signal', 'protocols', 'decoder', 'encoder', 'reconnect', 'limits', 'heartbeat'],
    context
  );
  if (provided.protocols !== undefined && !Array.isArray(provided.protocols))
    configError('WS protocols must be an array', 'API_CONFIG_INVALID', context);
  const options = {
    ...provided,
    ticket: { ...provided.ticket },
    ...(provided.protocols ? { protocols: [...provided.protocols] } : {})
  };
  const origin = originFor(state, options.origin, context);
  if (!record(provided.ticket)) configError('WS ticket configuration is required', 'API_CONFIG_INVALID', context);
  checkKeys(options.ticket, ['origin', 'path', 'audience', 'resource', 'auth'], context);
  const ticketOrigin = originFor(state, options.ticket.origin, context);
  requestURL(ticketOrigin.config.baseURL, options.ticket.path, undefined, context);
  validateRequestAuth(options.ticket.auth, context);
  for (const label of [
    options.ticket.audience,
    ...(options.ticket.resource === undefined ? [] : [options.ticket.resource])
  ])
    if (typeof label !== 'string' || !label.trim() || /[\u0000-\u001f\u007f]/u.test(label))
      configError('WS audience/resource must be nonempty labels', 'API_CONFIG_INVALID', context);
  if (
    options.signal &&
    (typeof options.signal.aborted !== 'boolean' || typeof options.signal.addEventListener !== 'function')
  )
    configError('Invalid WS AbortSignal', 'API_CONFIG_INVALID', context);
  for (const fn of [options.decoder, options.encoder])
    if (fn !== undefined && typeof fn !== 'function')
      configError('WS codecs must be functions', 'API_CONFIG_INVALID', context);
  if (
    options.protocols !== undefined &&
    (!Array.isArray(options.protocols) ||
      new Set(options.protocols).size !== options.protocols.length ||
      options.protocols.some(value => typeof value !== 'string' || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u.test(value)))
  )
    configError('Invalid WS subprotocols', 'API_CONFIG_INVALID', context);
  if (options.limits !== undefined && !record(options.limits)) configError('Invalid WS limits');
  const limits = receiveLimits(
    false,
    state.config.resources?.streams?.websocket,
    origin.config.streams?.websocket,
    options.limits
  );
  const base = new URL(origin.config.wsBaseURL ?? origin.config.baseURL, window.location.href);
  base.protocol = base.protocol === 'https:' || base.protocol === 'wss:' ? 'wss:' : 'ws:';
  const url = requestURL(base.href, options.path, undefined, context);
  if (options.reconnect !== undefined && options.reconnect !== false && !record(options.reconnect))
    configError('Invalid WS reconnect policy');
  const reconnect =
    options.reconnect === undefined || options.reconnect === false
      ? (false as const)
      : {
          baseDelayMs: 1000,
          maxDelayMs: 30000,
          ...options.reconnect
        };
  if (reconnect) validateRetry(reconnect);
  if (options.heartbeat !== undefined && options.heartbeat !== false) {
    if (!record(options.heartbeat)) configError('Invalid WS heartbeat');
    checkKeys(options.heartbeat, ['intervalMs', 'timeoutMs', 'ping', 'isPong'], context);
    positive(options.heartbeat.intervalMs, 1, 'heartbeat.intervalMs');
    positive(options.heartbeat.timeoutMs, 1, 'heartbeat.timeoutMs');
    if (typeof options.heartbeat.isPong !== 'function') configError('WS heartbeat needs isPong');
    options.heartbeat = Object.freeze({ ...options.heartbeat });
  }
  return {
    options,
    context: { ...context, originTag: options.origin, path: options.path },
    url,
    limits,
    reconnect,
    timeoutMs: origin.config.timeoutMs!
  };
}
