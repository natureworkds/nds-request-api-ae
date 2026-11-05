/** Native SSE fixture v1.0, 2026-11-04. Requires Node22 --experimental-eventsource; not AE acceptance. */
// Synthetic native-parser counterexample. Does not import or exercise AE.
const comments = ': ping\n'.repeat(40000);
const payload = comments + 'data: ok\n\n';
const limit = 262144;
await new Promise((resolve, reject) => {
  const source = new EventSource('data:text/event-stream;base64,' + Buffer.from(payload).toString('base64'));
  const timer = setTimeout(() => {
    source.close();
    reject(new Error('Native parser did not deliver in 2 seconds'));
  }, 2000);
  source.onmessage = event => {
    source.close();
    clearTimeout(timer);
    if (event.data !== 'ok') return reject(new Error('Unexpected data'));
    console.log(
      JSON.stringify({
        node: process.version,
        commentWireBytes: Buffer.byteLength(comments),
        eventDataBytes: Buffer.byteLength(event.data),
        profileMessageLimit: limit,
        blockWireExceedsLimit: Buffer.byteLength(payload) > limit,
        nativeEventSourceAccepted: true,
        scope: 'Native SSE parser only; not AE runtime or browser acceptance'
      })
    );
    resolve();
  };
  source.onerror = () => {
    source.close();
    clearTimeout(timer);
    reject(new Error('Native parser rejected the data URL fixture'));
  };
});
