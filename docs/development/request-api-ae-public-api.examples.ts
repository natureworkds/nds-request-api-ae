/**
 * A6 type examples v1.0, 2026-11-02. Initial U14-3/C31 verification cases.
 * Revision v1.1, 2026-11-04: C37 configuration and error typing; E24 remains unexecuted.
 * Revision v1.2, 2026-11-04: C38 optional budgets; E25 remains unexecuted.
 * Revision v1.3, 2026-11-05: C39 safe redirect diagnostics and no follow override; E26 remains unexecuted.
 * Compile with --noEmit; do not run. These are declarations, not SDK tests.
 * No new generator/runtime/Quasar integration is exercised by this file.
 */
import {
  http,
  createNdsAPI,
  createHttp,
  ApiError,
  allSettledLimited,
  createOperationContext,
  createBusinessResponsePolicy
} from './request-api-ae-public-core.js';
import type { HttpResult, NdsAPI, RequestOptions, ResponsePolicy } from './request-api-ae-public-core.js';
import type { AuthProvider, AuthCredential, RuntimeAuthRequirement } from './request-api-ae-public-auth.js';
import type { GeneratedOperation, GeneratedStreamOperation } from './request-api-ae-public-generated.js';
import { createSseClient, createWsClient } from './request-api-ae-public-streams.js';

interface User {
  readonly id: number;
  readonly name: string;
}
interface Envelope {
  readonly code: number;
  readonly data: User;
}
interface BadRequest {
  readonly reason: string;
}
type Success = HttpResult<Envelope, User, 200> | HttpResult<void, void, 204>;
declare const getUser: GeneratedOperation<[id: number], Success, { 400: BadRequest }>;
declare const userEvents: GeneratedStreamOperation<[channel: string], User>;
declare const runtime: NdsAPI;
declare const dynamic: boolean;

async function generatedTypes(error: unknown) {
  const data: User | void = await getUser(1);
  const full = await getUser(1, { withResponse: true });
  if (full.status === 200) {
    const name: string = full.body.data.name;
    const id: number = full.data.id;
    void [name, id];
  } else {
    const empty: void = full.body;
    void empty;
  }
  const mixed: User | void | Success = await getUser(1, { withResponse: dynamic });
  // @ts-expect-error Generated business parameters remain required and typed.
  await getUser('1');
  // @ts-expect-error Caller cannot replace the generated origin.
  await getUser(1, { origin: 'other' });
  // @ts-expect-error No arbitrary response decoding mode can invalidate generated types.
  await getUser(1, { responseType: 'blob' });
  // @ts-expect-error status must narrow the correlated response before body use.
  full.body.data.name;
  if (getUser.isError(error, 400)) {
    const reason: string = error.response.body.reason;
    const decoded: 'decoded' = error.response.bodyState;
    void [reason, decoded];
    // @ts-expect-error Guard does not invent a success body.
    error.response.body.data;
  }
  // @ts-expect-error Undeclared error status does not get a fabricated model.
  getUser.isError(error, 418);
  void [data, mixed];
}

async function manualHttp() {
  const raw: unknown = await http.get('/legacy', { origin: 'backend' });
  // @ts-expect-error No metadata means no fabricated fields.
  raw.id;
  const result: HttpResult<User> = await http.get<User>('/legacy', { origin: 'backend', withResponse: true });
  const sameSemantics: User = await http.get<User>('/legacy', { origin: 'backend', withResponse: false });
  const fromDecoder: User = await http.get('/legacy', {
    origin: 'backend',
    decoder: value => {
      if (typeof value !== 'object' || value === null || !('id' in value) || typeof value.id !== 'number')
        throw new Error('Invalid user');
      return { id: value.id, name: 'decoded example' };
    }
  });
  // @ts-expect-error Free HTTP still requires an explicit logical origin.
  await http.get('/legacy', {});
  // @ts-expect-error A shortcut cannot be changed to another method.
  await http.get('/legacy', { origin: 'backend', method: 'POST' });
  const promise = createNdsAPI({ origins: [{ tag: 'backend', baseURL: '/api' }] });
  // @ts-expect-error Advanced instance creation must be awaited.
  createHttp(promise);
  const bound = createHttp(await promise);
  await bound.post('/legacy', { origin: 'backend', json: { id: 1 } });
  void [result, sameSemantics, fromDecoder];
}

const provider: AuthProvider = {
  resolve: ({ schemes }) => ({
    credentials: Object.fromEntries(schemes.map(s => [s.key, { kind: 'bearer', token: 'synthetic-not-a-real-token' }])),
    context: { id: 'synthetic', sessionEpoch: 'epoch-1', credentialVersion: 1 }
  })
};
// @ts-expect-error A provider does not return completed header injection.
const headerProvider: AuthProvider = { resolve: () => ({ Authorization: 'synthetic' }) };
// @ts-expect-error Cookie is browser-managed; arbitrary cookie string is unsupported.
const cookie: AuthCredential = { kind: 'browser-cookie', value: 'synthetic' };
// @ts-expect-error Basic credential encoding must be explicit.
const basic: AuthCredential = { kind: 'basic', username: 'test', password: 'synthetic' };
const fallback: RuntimeAuthRequirement = { type: 'apiKey', in: 'header', name: 'X-Key' };

const policy = createBusinessResponsePolicy({ code: '/code', success: [200] });
// @ts-expect-error Policies classify synchronously, without async business workflows.
const asyncPolicy: ResponsePolicy = async () => ({ kind: 'pass' });
// @ts-expect-error Policies do not transform the returned DTO.
const dtoPolicy: ResponsePolicy = () => ({ id: 1 });

async function batchingAndLifecycle(error: unknown) {
  const tasks = [
    (signal: AbortSignal) => getUser(1, { signal }),
    (signal: AbortSignal) => getUser(2, { signal, withResponse: true })
  ] as const;
  const results = await allSettledLimited(tasks);
  if (results[0].status === 'fulfilled') {
    const user: User | void = results[0].value;
    void user;
  } else {
    const reason: unknown = results[0].reason;
    // @ts-expect-error Batch task rejection remains unknown.
    reason.kind;
  }
  const values = await allSettledLimited(tasks, { failFast: true });
  const full: Success = values[1];
  const op = createOperationContext(runtime, {
    operation: getUser,
    input: 1,
    subject: 'synthetic-subject',
    target: 'synthetic-environment'
  });
  const options: RequestOptions = op.requestOptions;
  op.release();
  if (ApiError.is(error, 'auth')) {
    const reason: 'expired' | 'rejected' | 'forbidden' = error.reason;
    const backendCode: string | number | undefined = error.code;
    const machineCode: string = error.errorCode;
    // @ts-expect-error Error guard does not invent an error body shape.
    error.response?.body.id;
    void [reason, backendCode, machineCode];
  }
  void [full, options];
}

async function streaming() {
  const stream = userEvents.stream('users');
  for await (const event of stream) {
    const name: string = event.data.name;
    void name;
    stream.close();
  }
  // @ts-expect-error A generated SSE operation is not an ordinary HTTP function.
  await userEvents('users');
  const free = createSseClient(runtime, { origin: 'backend', path: '/events' });
  for await (const event of free) {
    // @ts-expect-error Unspecified SSE message schema remains unknown.
    event.data.name;
    free.close();
  }
  const socket = createWsClient(runtime, {
    origin: 'backend',
    path: '/socket',
    ticket: { origin: 'backend', path: '/ticket', audience: 'synthetic' }
  });
  socket.onMessage(message => {
    // @ts-expect-error HTTP OpenAPI does not define arbitrary WS message types.
    message.type;
  });
  await socket.send('raw frame');
  socket.close();
}

void [
  generatedTypes,
  manualHttp,
  batchingAndLifecycle,
  streaming,
  provider,
  headerProvider,
  cookie,
  basic,
  fallback,
  policy,
  asyncPolicy,
  dtoPolicy
];

// C37 profile values are experimental inputs, not validated production defaults.
async function resourceTypes(error: unknown) {
  const instance = await createNdsAPI({
    origins: [{ tag: 'backend', baseURL: '/api', queue: { maxOutstanding: 128, maxQueueWaitMs: 15000 } }],
    resources: {
      http: { maxOutstanding: 512 },
      sharedWork: { maxOutstanding: 8 },
      auth: { maxContexts: 64 },
      streams: { maxConnections: 16, maxConsumers: 64, maxBufferedBytes: 33554432 }
    }
  });
  createSseClient(instance, { origin: 'backend', path: '/events', limits: { maxLineBytes: 65536 } });
  userEvents.stream('updates', { limits: { maxMessages: 128 } });
  createWsClient(instance, {
    origin: 'backend',
    path: '/socket',
    ticket: { origin: 'backend', path: '/ticket', audience: 'synthetic' },
    limits: { maxSendBufferedBytes: 1048576 }
  });
  if (ApiError.is(error)) {
    const limit: number | undefined = error.context.resource?.limit;
    const gap: boolean | undefined = error.context.resource?.gapPossible;
    const kind: 'config' | 'auth' | 'http' | 'business' | 'network' | 'timeout' | 'abort' | 'parse' = error.kind;
    // @ts-expect-error resource does not introduce a ninth kind.
    const resourceKind: 'resource' = error.kind;
    // @ts-expect-error consumer IDs are excluded from the safe JSON type.
    error.toJSON().resource?.consumerId;
    void [limit, gap, kind, resourceKind];
  }
  // @ts-expect-error ordinary HTTP calls cannot bypass the instance capacity.
  http.get('/orders', { origin: 'backend', limits: { maxOutstanding: 9999 } });
  // @ts-expect-error no implicit dropping policy in the generic stream contract.
  userEvents.stream('updates', { limits: { overflow: 'drop-oldest' } });
  instance.destroy();
}
void resourceTypes;

const sharedWorkOptions: import('./request-api-ae-public-core.js').ResourceLimits = {
  sharedWork: { maxOutstanding: 8 },
  auth: { maxContexts: 64 }
};
const sharedWorkDiagnostic: import('./request-api-ae-public-errors.js').ResourceFailureDetails = {
  resource: 'shared-work',
  scope: 'instance',
  limit: 8,
  current: 8,
  unit: 'tasks'
};
// @ts-expect-error failed-version records cannot be silently evicted by policy.
const invalidEviction: import('./request-api-ae-public-core.js').AuthContextLimits = { eviction: 'lru' };
// @ts-expect-error no public flag to return a running callback's permit early.
const invalidRelease: import('./request-api-ae-public-core.js').SharedWorkLimits = { releaseOnTimeout: true };
void [sharedWorkOptions, sharedWorkDiagnostic, invalidEviction, invalidRelease];

function redirectTypes(error: unknown) {
  if (ApiError.is(error, 'abort') && error.errorCode === 'API_REDIRECT_BLOCKED') {
    const state: 'may-have-executed' | undefined = error.context.redirect?.requestState;
    const safe = error.toJSON().redirect;
    // @ts-expect-error browser opaque redirects do not expose Location.
    error.context.redirect?.location;
    // @ts-expect-error redirect metadata is distinct from a resource-capacity diagnostic.
    const capacity: number = error.context.redirect?.limit;
    void [state, safe, capacity];
  }
  // @ts-expect-error runtime callers cannot bypass the final redirect policy.
  http.get('/orders', { origin: 'backend', redirect: 'follow' });
  // @ts-expect-error generated API callers cannot supply raw transport options.
  getUser(1, { redirect: 'follow' });
}
void redirectTypes;
