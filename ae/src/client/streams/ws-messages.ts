import type { WsOptions, WsData } from '../stream-types.js';
import type { WsResourceLimits } from '../core/types.js';
import { ApiError, ApiConfigError, ApiParseError, ApiNetworkError, type ApiErrorUnion } from '../errors.js';
import { controlledSync } from '../core/scheduling/control-work.js';
import { StreamBudget, StreamFrame, resourceError } from './resources.js';
import { ReceiveHub } from './consumers.js';
import { dataBytes, wireData } from './ws-data.js';
interface Incoming<T> {
  read(): T;
}

/** Owns message delivery only; the handle owns native connection/recovery and termination. */
export function wsMessages<R, S>(
  budget: StreamBudget,
  options: WsOptions<R, S>,
  limits: Required<WsResourceLimits>,
  socket: () => WebSocket | undefined,
  check: () => void,
  activate: () => void,
  finish: (error?: ApiErrorUnion) => void,
  heartbeat: { active(): boolean; receive(value: R): void }
) {
  const context = budget.context,
    state = budget.state;
  const hub = new ReceiveHub<Incoming<R>>(budget, limits, () => finish());
  const send = async (message: S): Promise<void> => {
    let value: unknown;
    try {
      value = options.encoder ? controlledSync(state, context, () => options.encoder!(message)) : message;
    } catch (cause) {
      if (ApiError.is(cause)) throw cause;
      throw new ApiConfigError('WS encoder failed', { errorCode: 'API_CONFIG_INVALID', context });
    }
    const bytes = dataBytes(value, context);
    if (bytes > limits.maxMessageBytes)
      throw resourceError(context, 'API_STREAM_MESSAGE_TOO_LARGE', {
        resource: 'ws-send',
        scope: 'connection',
        limit: limits.maxMessageBytes,
        current: 0,
        attempted: bytes,
        unit: 'bytes',
        requestState: 'not-sent'
      });
    const data = wireData(value as WsData);
    check();
    const target = socket();
    if (!target || target.readyState !== WebSocket.OPEN)
      throw new ApiConfigError('WS is not open', { errorCode: 'API_INSTANCE_NOT_READY', context });
    const buffered = target.bufferedAmount;
    if (bytes > limits.maxSendBufferedBytes - buffered)
      throw resourceError(context, 'API_WS_SEND_BUFFER_FULL', {
        resource: 'ws-send',
        scope: 'connection',
        limit: limits.maxSendBufferedBytes,
        current: buffered,
        attempted: bytes,
        unit: 'bytes',
        requestState: 'not-sent'
      });
    // No await or host callback between native readiness/capacity checks and send.
    try {
      target.send(data);
    } catch {
      throw new ApiNetworkError('Native WS send failed', { errorCode: 'API_NETWORK_FAILED', context });
    }
  };
  const receive = (value: unknown) => {
    const bytes = dataBytes(value, context);
    if (bytes > limits.maxMessageBytes)
      throw resourceError(context, 'API_STREAM_MESSAGE_TOO_LARGE', {
        resource: 'stream-receive',
        scope: 'connection',
        limit: limits.maxMessageBytes,
        current: 0,
        attempted: bytes,
        unit: 'bytes',
        gapPossible: true
      });
    if (!hub.active && !heartbeat.active()) return;
    const backing = ArrayBuffer.isView(value) ? value.buffer : value instanceof ArrayBuffer ? value : undefined;
    let decoded = false,
      result: R;
    const item: Incoming<R> = {
      read() {
        check();
        if (!decoded) {
          try {
            result = options.decoder ? controlledSync(state, context, () => options.decoder!(value)) : (value as R);
          } catch (cause) {
            if (ApiError.is(cause)) throw cause;
            throw new ApiParseError('WS decoder failed', { errorCode: 'API_PARSE_FAILED', context });
          }
          check();
          decoded = true;
        }
        return result;
      }
    };
    const frame = new StreamFrame(item, bytes, backing ? budget.retainBacking(backing) : budget.take(bytes));
    try {
      if (heartbeat.active()) heartbeat.receive(item.read());
      hub.publishNow(frame);
    } finally {
      frame.drop();
    }
  };
  const onMessage = (listener: (message: R) => void) => {
    if (typeof listener !== 'function')
      throw new ApiConfigError('A WS message listener must be a function', {
        errorCode: 'API_CONFIG_INVALID',
        context
      });
    return hub.onValue(item => {
      let value: R;
      try {
        value = item.read();
      } catch (cause) {
        finish(ApiError.from(cause, context));
        return;
      }
      return listener(value);
    });
  };
  const messages = (): AsyncIterable<R> => ({
    [Symbol.asyncIterator]() {
      const iterator = hub.iterator(async () => {
        try {
          activate();
        } catch (cause) {
          const error = ApiError.from(cause, context);
          finish(error);
          throw error;
        }
      });
      return {
        async next(): Promise<IteratorResult<R>> {
          const result = await iterator.next();
          if (result.done) return { done: true, value: undefined };
          try {
            return { done: false, value: result.value.read() };
          } catch (cause) {
            const error = ApiError.from(cause, context);
            finish(error);
            void iterator.return?.(); // This terminal error has already been delivered by this next.
            throw error;
          }
        },
        async return(): Promise<IteratorResult<R>> {
          await iterator.return?.();
          return { done: true, value: undefined };
        }
      };
    }
  });
  return { hub, send, receive, onMessage, messages };
}
