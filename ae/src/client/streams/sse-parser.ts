export interface SseMessage {
  data: string;
  event: string;
  id: string;
}
/** WHATWG text/event-stream line parser; decoder and reconnect policy are owned by the client. */
export class SseParser {
  private buffer = '';
  private data: string[] = [];
  private event = '';
  private id: string;
  constructor(
    id: string,
    private readonly message: (message: SseMessage) => void,
    private readonly updateId: (id: string) => void,
    private readonly retry: (delay: number) => void
  ) {
    this.id = id;
  }
  feed(chunk: string): void {
    this.buffer += chunk;
    let start = 0;
    for (let index = 0; index < this.buffer.length; index++) {
      const char = this.buffer[index];
      if (char !== '\r' && char !== '\n') continue;
      if (char === '\r' && index === this.buffer.length - 1) break;
      this.line(this.buffer.slice(start, index));
      if (char === '\r' && this.buffer[index + 1] === '\n') index++;
      start = index + 1;
    }
    this.buffer = this.buffer.slice(start);
  }
  private line(line: string): void {
    if (line === '') {
      this.updateId(this.id);
      if (this.data.length) this.message({ data: this.data.join('\n'), event: this.event || 'message', id: this.id });
      this.data = [];
      this.event = '';
      return;
    }
    if (line.startsWith(':')) return;
    const separator = line.indexOf(':');
    const field = separator < 0 ? line : line.slice(0, separator);
    let value = separator < 0 ? '' : line.slice(separator + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') this.data.push(value);
    else if (field === 'event') this.event = value;
    else if (field === 'id' && !value.includes('\0')) this.id = value;
    else if (field === 'retry' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) this.retry(Number(value));
  }
}
