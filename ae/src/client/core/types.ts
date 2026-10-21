export type QueryScalar = string | number | boolean | null | undefined;
export type QueryValue = QueryScalar | readonly QueryScalar[] | Record<string, unknown>;
export type QueryParams = Record<string, QueryValue>;
export type ResponseType = 'json' | 'text' | 'blob' | 'arraybuffer' | 'auto';
export interface RetryOptions {
  limit?: number;
  methods?: readonly string[];
  delay?: number;
}
export interface RequestOptions {
  params?: QueryParams;
  data?: unknown;
  /** Send a raw browser request body such as text, Blob, or ArrayBuffer. */
  body?: BodyInit;
  headers?: HeadersInit;
  responseType?: ResponseType;
  origin?: string;
  inter?: string;
  signal?: AbortSignal;
  serializeParams?: (params: QueryParams) => URLSearchParams;
  timeout?: number;
  retry?: RetryOptions;
  /** Override inherited authentication for this request; `none` opts out explicitly. */
  auth?: AuthProvider | 'none';
  /** OpenAPI security declaration associated with a generated operation. */
  securityContext?: OpenApiSecurityContext;
}
export interface OpenApiSecurityScheme {
  readonly name: string;
  readonly type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect' | 'mutualTLS';
  readonly scheme?: string;
  readonly in?: 'header' | 'query' | 'cookie';
  readonly parameterName?: string;
  readonly bearerFormat?: string;
}
export interface OpenApiSecurityContext {
  /** False means the document did not declare security at document or operation level. */
  readonly declared: boolean;
  /** OpenAPI alternatives: each object is an AND set; entries in the array are OR choices. */
  readonly requirements: readonly Readonly<Record<string, readonly string[]>>[];
  /** Safe scheme metadata only; credential values never belong in an OpenAPI document. */
  readonly schemes: readonly OpenApiSecurityScheme[];
}
export interface AuthContext extends RequestContext {}
export type AuthProvider = (context: AuthContext) => HeadersInit | void | Promise<HeadersInit | void>;
export interface AuthConfig {
  /** Instance-wide default. Origins do not receive it unless explicitly allowed below. */
  provider?: AuthProvider;
  /** Per-origin replacement or explicit anonymous access. */
  origins?: Readonly<Record<string, AuthProvider | 'none'>>;
  /** Origin tags that inherit the instance default provider. */
  inheritOrigins?: readonly string[];
}
export interface TransportOptions extends Omit<
  RequestOptions,
  'data' | 'params' | 'origin' | 'inter' | 'serializeParams' | 'securityContext' | 'body'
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
  readonly security?: OpenApiSecurityContext;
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
  auth?: AuthConfig;
}
export interface RequestEvents {
  start: RequestContext;
  finish: RequestContext;
  error: { context: RequestContext; error: unknown };
  abort: RequestContext;
}
