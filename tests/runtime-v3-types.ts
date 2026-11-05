import { createNdsAPI, createHttp, ApiError } from '../ae/src/client/index.js';

async function types() {
  const instance = await createNdsAPI({ origins: [{ tag: 'backend', baseURL: '/api', auth: 'none' }] });
  const http = createHttp(instance);
  const raw = await http.get('/unknown', { origin: 'backend' });
  // @ts-expect-error No metadata/decoder means unknown, not an invented DTO.
  raw.data;
  const full = await http.get<{ code: number }>('/known', { origin: 'backend', withResponse: true });
  const code: number = full.body.code;
  const status: number = full.status;
  const declared = await http.get<{ code: number }>('/known', { origin: 'backend' });
  const declaredCode: number = declared.code;
  // @ts-expect-error No raw Fetch redirect override.
  http.get('/known', { origin: 'backend', redirect: 'follow' });
  // @ts-expect-error Origins are explicit for free HTTP requests.
  http.get('/known', {});
  // @ts-expect-error NdsAPI is a type, not a publicly constructible legacy class.
  new instance();
  void [code, status, declaredCode];
}
function errorTypes(value: unknown) {
  if (ApiError.is(value, 'abort') && value.errorCode === 'API_REDIRECT_BLOCKED') {
    const state: 'may-have-executed' | undefined = value.context.redirect?.requestState;
    // @ts-expect-error No readable Location on an opaque redirect.
    value.context.redirect?.location;
    void state;
  }
}
void [types, errorTypes];
