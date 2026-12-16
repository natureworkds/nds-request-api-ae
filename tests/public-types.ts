import { createNdsAPI, createHttp, http, type HttpResult, type NdsAPI } from '../ae/dist/client/index.js';
import type { GeneratedOperation } from '../ae/dist/client/generated.js';
import { createSseClient } from '../ae/dist/client/sse.js';
import { createWsClient } from '../ae/dist/client/ws.js';

type Item = { id: number };
type GetItem = GeneratedOperation<[id: number], HttpResult<{ data: Item }, Item, 200>, { 404: { reason: string } }>;

export async function checkPublicTypes(getItem: GetItem, error: unknown): Promise<void> {
  const origin = 'backend';
  const api: NdsAPI = await createNdsAPI({ origins: [{ tag: origin, baseURL: '/api', auth: 'none' }] });
  const client = createHttp(api);
  const raw = await client.get('/unknown', { origin });
  // @ts-expect-error No inferred DTO without a schema or decoder.
  void raw.id;
  // @ts-expect-error A free request requires an origin.
  void client.get('/item', {});
  const item = await client.get<Item>('/item', { origin, withResponse: true });
  const id: number = item.body.id;
  // @ts-expect-error Declared response fields retain their types.
  const bad: string = item.data.id;
  const lazy: Promise<number> = http.get<number>('/number', { origin });
  const data: Item = await getItem(id);
  const full = await getItem(id, { withResponse: true });
  const status: 200 = full.status;
  const original: Item = full.body.data;
  // @ts-expect-error Only documented error statuses can narrow the error.
  getItem.isError(error, 500);
  if (getItem.isError(error, 404)) {
    const reason: string = error.response.body.reason;
    void reason;
  }

  const stream = createSseClient(api, { origin, path: '/events', decoder: String });
  for await (const event of stream) {
    const text: string = event.data;
    // @ts-expect-error Decoded SSE payloads are strings here.
    void event.data.id;
    void text;
  }
  const socket = createWsClient(api, {
    origin,
    path: '/socket',
    ticket: { origin, path: '/ticket', audience: 'updates' },
    decoder: String,
    encoder: (value: Item) => JSON.stringify(value)
  });
  const unsubscribe = socket.onMessage(message => message.toUpperCase());
  await socket.send(data);
  // @ts-expect-error The encoder requires an Item.
  await socket.send('raw');
  unsubscribe();
  socket.close();
  stream.close();
  api.destroy();
  void [bad, lazy, status, original];
}
