import type { RuntimeState } from '../core/state.js';
import type { ApiErrorContext } from '../core/error-types.js';
import type { WsOptions } from '../stream-types.js';
import { ApiError, ApiTimeoutError, ApiConfigError, type ApiErrorUnion } from '../errors.js';
import { controlledSync } from '../core/scheduling/control-work.js';
import { deadlineTimer } from '../core/foundation/deadline.js';

/** One ping deadline at a time; local send pressure never starts a false server timeout. */
export function heartbeat<R, S>(
  state: RuntimeState,
  config: WsOptions<R, S>['heartbeat'],
  context: ApiErrorContext,
  send: (value: S) => Promise<void>,
  notify: (error: ApiErrorUnion) => void,
  fail: (error: ApiErrorUnion) => void
) {
  let stopped = false,
    waiting = false;
  let stopTimer = () => {};
  const schedule = () => {
    if (!config || stopped) return;
    stopTimer = deadlineTimer(performance.now() + config.intervalMs, () => {
      if (stopped) return;
      void send(config.ping).then(
        () => {
          if (stopped) return;
          waiting = true;
          stopTimer = deadlineTimer(performance.now() + config.timeoutMs, () => {
            if (!stopped && waiting)
              fail(
                new ApiTimeoutError('WS heartbeat timed out', {
                  errorCode: 'API_TIMEOUT',
                  context
                })
              );
          });
        },
        cause => {
          if (stopped) return;
          const error = ApiError.from(cause, context);
          if (error.kind === 'abort' && error.context.resource) {
            notify(error);
            schedule();
          } else fail(error);
        }
      );
    });
  };
  schedule();
  return {
    get active() {
      return !!config;
    },
    received(value: R) {
      if (!config || stopped || !waiting) return;
      const pong = controlledSync(state, context, () => config.isPong(value));
      if (typeof pong !== 'boolean')
        throw new ApiConfigError('WS isPong must return boolean', {
          errorCode: 'API_CONFIG_INVALID',
          context
        });
      if (pong) {
        waiting = false;
        stopTimer();
        schedule();
      }
    },
    stop() {
      stopped = true;
      stopTimer();
    }
  };
}
