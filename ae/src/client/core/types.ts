export type QueryScalar = string | number | boolean | null | undefined;
export type QueryValue = QueryScalar | readonly QueryScalar[] | Record<string, unknown>;
export type QueryParams = Record<string, QueryValue>;
export type ResponseType = 'json' | 'text' | 'blob' | 'arraybuffer';
export interface RetryOptions {
  limit?: number;
  methods?: readonly string[];
  delay?: number;
}
export interface RequestOptions {
  params?: QueryParams;
  data?: unknown;
  headers?: HeadersInit;
  responseType?: ResponseType;
  origin?: string;
  inter?: string;
  signal?: AbortSignal;
  serializeParams?: (params: QueryParams) => URLSearchParams;
  timeout?: number;
  retry?: RetryOptions;
}
export interface TransportOptions extends Omit<
  RequestOptions,
  'data' | 'params' | 'origin' | 'inter' | 'serializeParams'
> {
  method?: string;
  body?: BodyInit;
  json?: unknown;
}
export interface OriginConfig {
  tag: string;
  name?: string;
  aliases?: readonly string[];
  baseURL: string;
  headers?: HeadersInit;
  timeout?: number;
  concurrency?: number;
  retry?: RetryOptions;
  successCode?: string | number;
  scheme?: string;
  defaultInterface?: string;
}
export interface RequestContext {
  readonly id: symbol;
  readonly origin: string;
  readonly inter: string;
  readonly url: string;
  readonly method: string;
}
export interface RequestScheme {
  beforeRequest?: (options: TransportOptions, context: RequestContext) => void | Promise<void>;
  transform?: (payload: unknown, context: RequestContext) => unknown | Promise<unknown>;
  dispose?: () => void;
}
export interface NdsRequestConfig {
  origins: readonly OriginConfig[];
  defaultOrigin?: string;
  customSchemes?: Readonly<Record<string, (origin: Readonly<OriginConfig>) => RequestScheme | Promise<RequestScheme>>>;
  onError?: (error: unknown, context: RequestContext) => void | Promise<void>;
}
export interface RequestEvents {
  start: RequestContext;
  finish: RequestContext;
  error: { context: RequestContext; error: unknown };
  abort: RequestContext;
}
