import type { OpenResponse } from '../core/http/request.js';
import type { SseEvent } from '../stream-types.js';
import type { Decoder } from '../core/types.js';
import { ApiError, ApiParseError } from '../errors.js';
import { controlledSync } from '../core/scheduling/control-work.js';
import { cancelled, waitFor, sleep } from '../core/foundation/guards.js';
import { SseParser } from './sse-parser.js';
import { ReceiveHub } from './consumers.js';
import { StreamBudget, StreamFrame } from './resources.js';

/** A single reader, no tee or read-ahead list. Partial storage belongs to this run. */
export async function readSse<T>(
  opened: OpenResponse,
  budget: StreamBudget,
  hub: ReceiveHub<SseEvent<T>>,
  limits: { maxLineBytes: number; maxMessageBytes: number },
  signal: AbortSignal,
  decoder: Decoder<T> | undefined,
  initialId: string,
  cursor: (id: string) => void,
  retry: (ms: number) => void
): Promise<void> {
  const reader = opened.response.body!.getReader();
  let parser: SseParser | undefined;
  try {
    parser = new SseParser(
      budget,
      limits,
      async raw => {
        cancelled(signal, budget.context);
        opened.assertCurrent();
        let data: T;
        try {
          data = decoder
            ? controlledSync(budget.state, budget.context, () => decoder(raw.value.rawData))
            : (raw.value.rawData as T);
        } catch (cause) {
          if (ApiError.is(cause)) throw cause;
          throw new ApiParseError('SSE decoder failed', {
            errorCode: 'API_PARSE_FAILED',
            context: { ...budget.context, phase: 'parse' },
            cause
          });
        }
        cancelled(signal, budget.context);
        opened.assertCurrent();
        raw.retain();
        const frame = new StreamFrame<SseEvent<T>>({ ...raw.value, data }, raw.bytes, () => raw.drop());
        try {
          await hub.publish(frame);
        } finally {
          frame.drop();
        }
      },
      cursor,
      retry,
      initialId
    );
    for (;;) {
      await hub.ready();
      cancelled(signal, budget.context);
      const chunk = await waitFor(reader.read(), signal, budget.context);
      cancelled(signal, budget.context);
      opened.assertCurrent();
      if (chunk.done) return; // Unterminated event/line at EOF is deliberately discarded.
      await parser.feed(chunk.value, () => sleep(0, signal, budget.context));
    }
  } finally {
    parser?.close();
    void reader.cancel().catch(() => {});
    opened.close();
  }
}
