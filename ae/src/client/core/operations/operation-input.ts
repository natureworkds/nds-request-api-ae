import type { ContextRecord } from './idempotency.js';
import type { RuntimeState } from '../state.js';
import type { PreparedRequest } from '../http/request-input.js';
import type { ApiErrorContext } from '../error-types.js';
import type { QueryParams } from '../types.js';
import { requestURL, requestHeaders } from '../foundation/url.js';
import { record, checkKeys } from '../foundation/guards.js';
import { copyInput, invalidInput, bodyFingerprint, digest, stableInput } from './helper-input.js';
interface Wire {
  path: string;
  encodedQuery?: string;
  query?: QueryParams;
  headers?: HeadersInit;
  body?: BodyInit;
  json?: unknown;
}
async function fingerprint(
  url: URL,
  headers: Headers,
  body: BodyInit | null | undefined,
  context: ApiErrorContext
): Promise<string> {
  const semantics = [...headers].filter(([key]) => !['authorization', 'idempotency-key', 'x-request-id'].includes(key));
  let content: string;
  if (typeof body === 'string' && /(?:application\/json|\+json)(?:;|$)/i.test(headers.get('Content-Type') ?? '')) {
    try {
      content = await digest(stableInput(JSON.parse(body)));
    } catch {
      invalidInput(context, 'JSON operation content cannot be fingerprinted');
    }
  } else content = await bodyFingerprint(body, context);
  return digest(JSON.stringify([url.href, semantics, content]));
}
export function inputForContext(prepared: PreparedRequest): Promise<string> {
  const body = copyInput(prepared.bodySnapshot.create(), prepared.context).value;
  return fingerprint(prepared.url, prepared.headers, body, prepared.context);
}
export async function contextFingerprint(
  state: RuntimeState,
  entry: ContextRecord,
  context: ApiErrorContext
): Promise<string> {
  const snapshot = copyInput(entry.snapshot, context).value;
  const raw = entry.prepare ? entry.prepare(snapshot) : (snapshot ?? {});
  if (raw && typeof Reflect.get(Object(raw), 'then') === 'function') {
    await Promise.resolve(raw).catch(() => {});
    invalidInput(context, 'Generated input codecs must be synchronous');
  }
  if (!record(raw)) invalidInput(context, 'Free HTTP context input must be a request-input object');
  checkKeys(
    raw,
    entry.prepare ? ['path', 'encodedQuery', 'query', 'headers', 'body', 'json'] : ['query', 'headers', 'body', 'json'],
    context
  );
  const wire = raw as unknown as Wire;
  const path = entry.prepare ? wire.path : entry.identity.path;
  const origin = state.origins.get(entry.identity.origin)!;
  const url = requestURL(origin.config.baseURL, path, wire.query, context);
  if (wire.encodedQuery !== undefined) url.search = wire.encodedQuery;
  const headers = requestHeaders(wire.headers, context);
  let body = wire.body;
  if (wire.json !== undefined) {
    if (wire.body !== undefined) invalidInput(context);
    body = JSON.stringify(wire.json);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  }
  return fingerprint(url, headers, body, context);
}
