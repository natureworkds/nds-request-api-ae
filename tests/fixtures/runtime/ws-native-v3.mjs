export class NativeWsFixture extends EventTarget {
  static OPEN = 1;
  static instances = [];
  readyState = 0;
  bufferedAmount = 0;
  sends = [];
  closes = [];
  constructor(url, protocols) {
    super();
    this.url = url.href;
    this.protocols = protocols;
    NativeWsFixture.instances.push(this);
    queueMicrotask(() => {
      if (this.readyState) return;
      this.readyState = 1;
      this.dispatchEvent(new Event('open'));
    });
  }
  send(data) {
    this.sends.push(data);
  }
  receive(data) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
  close(code, reason) {
    this.closes.push({ code, reason });
    this.readyState = 3;
  }
}
export async function withNativeFixture(run) {
  const original = globalThis.WebSocket;
  NativeWsFixture.instances = [];
  globalThis.WebSocket = NativeWsFixture;
  try {
    return await run(NativeWsFixture);
  } finally {
    globalThis.WebSocket = original;
  }
}
