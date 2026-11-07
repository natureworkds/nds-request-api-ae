import type { SseEvent } from '../stream-types.js';
import { StreamBudget, StreamFrame, textBytes, resourceError } from './resources.js';

type RawEvent = SseEvent<string>;
interface Field {
  value: string;
  release: () => void;
}

/** Byte-delimited UTF-8 parsing keeps partial lines bounded, including split CRLF/BOM. */
export class SseParser {
  private line: number[] = [];
  private data: Field = { value: '', release() {} };
  private type: Field = { value: '', release() {} };
  private id: Field = { value: '', release() {} };
  private skipLF = false;
  private first = true;
  private ended = false;
  constructor(
    readonly budget: StreamBudget,
    readonly limits: { maxLineBytes: number; maxMessageBytes: number },
    readonly event: (frame: StreamFrame<RawEvent>) => Promise<void>,
    readonly cursor: (id: string) => void,
    readonly retry: (ms: number) => void,
    initialId = ''
  ) {
    this.id = this.replace(this.id, initialId);
  }
  async feed(chunk: Uint8Array, yieldWork: () => Promise<void> = async () => {}): Promise<void> {
    // A view keeps the entire backing allocation alive until this feed has finished.
    const releaseChunk = this.budget.take(chunk.buffer.byteLength);
    let work = 0;
    try {
      for (const byte of chunk) {
        if (this.ended) return;
        if (this.skipLF) {
          this.skipLF = false;
          if (byte === 10) continue;
        }
        if (byte === 10 || byte === 13) {
          this.skipLF = byte === 13;
          await this.flush();
        } else {
          if (this.line.length >= this.limits.maxLineBytes)
            throw this.tooLarge(this.limits.maxLineBytes, this.line.length, 1);
          this.budget.add(1);
          this.line.push(byte);
        }
        if (++work >= 16384) {
          work = 0;
          await yieldWork();
        }
      }
    } finally {
      releaseChunk();
    }
  }
  close(): void {
    if (this.ended) return;
    this.ended = true;
    this.clearLine();
    this.data.release();
    this.type.release();
    this.id.release();
    this.data = this.type = this.id = { value: '', release() {} };
  }
  private clearLine(): void {
    this.budget.drop(this.line.length);
    this.line = [];
  }
  private replace(old: Field, value: string): Field {
    const release = this.budget.take(textBytes(value));
    old.release();
    return { value, release };
  }
  private async flush(): Promise<void> {
    // The temporary decoded line coexists with the source bytes until processing ends.
    const releaseCopy = this.budget.take(this.line.length);
    let line: string;
    try {
      line = new TextDecoder('utf-8', { ignoreBOM: true }).decode(Uint8Array.from(this.line));
    } finally {
      releaseCopy();
    }
    const releaseLine = this.budget.take(textBytes(line));
    this.clearLine();
    try {
      let text = line;
      if (this.first) {
        this.first = false;
        if (text.startsWith('\uFEFF')) text = text.slice(1);
      }
      if (!text) {
        await this.dispatch();
        return;
      }
      if (text.startsWith(':')) return;
      const colon = text.indexOf(':');
      const field = colon < 0 ? text : text.slice(0, colon);
      let value = colon < 0 ? '' : text.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'data') {
        // The final trailing LF is excluded from the message limit.
        const current = Math.max(0, textBytes(this.data.value) - 1);
        const extra = textBytes(value) + (this.data.value ? 1 : 0);
        if (extra > this.limits.maxMessageBytes - current)
          throw this.tooLarge(this.limits.maxMessageBytes, current, extra);
        this.data = this.replace(this.data, this.data.value + value + '\n');
      } else if (field === 'event') this.type = this.replace(this.type, value);
      else if (field === 'id' && !value.includes('\0')) this.id = this.replace(this.id, value);
      else if (field === 'retry' && /^[0-9]+$/.test(value)) {
        const ms = Number(value);
        if (Number.isSafeInteger(ms)) this.retry(ms);
      }
    } finally {
      releaseLine();
    }
  }
  private async dispatch(): Promise<void> {
    this.cursor(this.id.value);
    const event = this.type.value || 'message';
    this.type = this.replace(this.type, '');
    if (!this.data.value) return;
    const rawData = this.data.value.slice(0, -1);
    const bytes = textBytes(rawData);
    const release = this.budget.take(bytes + textBytes(event) + textBytes(this.id.value));
    const frame = new StreamFrame<RawEvent>({ id: this.id.value, event, data: rawData, rawData }, bytes, release);
    this.data = this.replace(this.data, '');
    try {
      await this.event(frame);
    } finally {
      frame.drop();
    }
  }
  private tooLarge(limit: number, current: number, attempted: number) {
    return resourceError(this.budget.context, 'API_STREAM_MESSAGE_TOO_LARGE', {
      resource: 'stream-parser',
      scope: 'connection',
      limit,
      current,
      attempted,
      unit: 'bytes',
      gapPossible: true
    });
  }
}
