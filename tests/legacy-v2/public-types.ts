import { NdsAPI, createHttp, http, useApi } from '../../ae/dist/client/index.js';
import { SseClient } from '../../ae/dist/client/sse.js';
import { WsClient } from '../../ae/dist/client/ws.js';
export async function checkPublicTypes(api: NdsAPI): Promise<void> {
  const client = createHttp(api);
  const item = await client.get<{ id: number }>('/item');
  const id: number = item.id;
  // @ts-expect-error Calls retain their own response shape.
  const bad: string = item.id;
  const another: Promise<string> = client.get<string>('/name');
  const lazy: Promise<number> = http.get<number>('/number');
  const result = await useApi(() => client.get<{ id: number }>('/item'));
  const optionalId: number | undefined = result.data?.id;
  // @ts-expect-error Response type names follow the public contract exactly.
  void client.get('/binary', { responseType: 'arrayBuffer' });
  // @ts-expect-error The generic belongs to request calls, not the API class.
  const invalid: NdsAPI<string> = api;
  const stream = new SseClient({
    url: 'https://example.com/events',
    onMessage: event => {
      const text: string = event.data;
      void text;
    }
  });
  const socket = new WsClient({
    url: 'wss://example.com/socket',
    heartbeat: {
      message: 'ping',
      isHeartbeatResponse: value => value === 'pong',
      interval: 1000,
      pongTimeout: 500
    }
  });
  void [id, bad, another, lazy, optionalId, invalid, stream, socket];
}
