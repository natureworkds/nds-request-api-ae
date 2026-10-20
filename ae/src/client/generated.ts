import { createHttp } from './http.js';
import type { NdsAPI } from './core/api.js';
import type { RequestOptions } from './core/types.js';

export type GeneratedHttpMethod = 'get' | 'head' | 'post' | 'put' | 'delete' | 'patch';
export interface GeneratedClientConfig {
  /** Stable datasource identity from the generator configuration. */
  sourceId: string;
  /** Existing NdsAPI origin name/tag. */
  origin: string;
  /** Optional common path prefix, such as `/v1`. */
  basePath?: string;
}
export interface GeneratedOperation {
  /** OpenAPI operationId; required and unique within this datasource client. */
  operationId: string;
  method: GeneratedHttpMethod;
  /** OpenAPI path template, for example `/users/{userId}`. */
  path: string;
}
export type GeneratedOperationOptions = Omit<RequestOptions, 'origin' | 'inter'> & {
  pathParams?: Readonly<Record<string, string | number>>;
};
export interface GeneratedApiGroup {
  define<Args, Result = unknown>(
    operation: GeneratedOperation,
    buildOptions: (args: Args) => GeneratedOperationOptions
  ): (args: Args) => Promise<Result>;
}
export interface GeneratedApiClient {
  readonly sourceId: string;
  readonly origin: string;
  group(name: string): GeneratedApiGroup;
}

interface ClientRecord {
  config: Required<GeneratedClientConfig>;
  client: GeneratedApiClient;
}

const clients = new WeakMap<NdsAPI, Map<string, ClientRecord>>();
const methods: Record<GeneratedHttpMethod, 'get' | 'head' | 'post' | 'put' | 'delete' | 'patch'> = {
  get: 'get',
  head: 'head',
  post: 'post',
  put: 'put',
  delete: 'delete',
  patch: 'patch'
};

function normalizePath(value: string, field: string): string {
  if ((!value && field !== 'basePath') || value.includes('?') || value.includes('#') || value.includes('://'))
    throw new TypeError(`${field} must be a relative URL path`);
  const path = `/${value}`.replace(/\/{2,}/g, '/');
  if (path.split('/').some(segment => segment === '.' || segment === '..'))
    throw new TypeError(`${field} cannot contain dot segments`);
  return path.replace(/\/$/, '') || '/';
}

function resolvePath(template: string, pathParams: GeneratedOperationOptions['pathParams']): string {
  const used = new Set<string>();
  const path = template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) throw new TypeError(`Missing path parameter: ${name}`);
    used.add(name);
    return encodeURIComponent(String(value));
  });
  if (/[{}]/.test(path)) throw new TypeError('Invalid OpenAPI path template');
  const extra = Object.keys(pathParams ?? {}).find(name => !used.has(name));
  if (extra) throw new TypeError(`Unknown path parameter: ${extra}`);
  return path;
}

/**
 * Bind generated operation functions to one explicit NdsAPI instance.
 * Repeated calls for the same instance/source return the same client; conflicting
 * configuration or duplicate operationIds fail instead of silently shadowing an API.
 */
export function createGeneratedClient(api: NdsAPI, config: GeneratedClientConfig): GeneratedApiClient {
  if (!config || !config.sourceId?.trim() || !config.origin?.trim())
    throw new TypeError('Generated client sourceId and origin are required');
  const normalized: Required<GeneratedClientConfig> = {
    sourceId: config.sourceId.trim(),
    origin: config.origin.trim(),
    basePath: normalizePath(config.basePath ?? '', 'basePath')
  };
  let bySource = clients.get(api);
  if (!bySource) {
    bySource = new Map();
    clients.set(api, bySource);
  }
  const existing = bySource.get(normalized.sourceId);
  if (existing) {
    if (existing.config.origin !== normalized.origin || existing.config.basePath !== normalized.basePath)
      throw new TypeError(`Conflicting generated client configuration for sourceId: ${normalized.sourceId}`);
    return existing.client;
  }

  const http = createHttp(api);
  const operations = new Set<string>();
  const groups = new Map<string, GeneratedApiGroup>();
  const client: GeneratedApiClient = Object.freeze({
    sourceId: normalized.sourceId,
    origin: normalized.origin,
    group(name: string): GeneratedApiGroup {
      if (!name.trim()) throw new TypeError('Generated API group name is required');
      let group = groups.get(name);
      if (!group) {
        group = Object.freeze({
          define<Args, Result = unknown>(
            operation: GeneratedOperation,
            buildOptions: (args: Args) => GeneratedOperationOptions
          ): (args: Args) => Promise<Result> {
            const operationId = operation?.operationId?.trim();
            if (!operationId) throw new TypeError('OpenAPI operationId is required');
            if (!operation.path || !methods[operation.method])
              throw new TypeError(`Invalid generated operation: ${operationId}`);
            if (operations.has(operationId))
              throw new TypeError(`Duplicate operationId in datasource ${normalized.sourceId}: ${operationId}`);
            const pathTemplate = normalizePath(operation.path, `operation ${operationId} path`);
            operations.add(operationId);
            return args => {
              const { pathParams, ...options } = buildOptions(args);
              const path = normalizePath(resolvePath(pathTemplate, pathParams), `operation ${operationId} path`);
              const url = `${normalized.basePath === '/' ? '' : normalized.basePath}${path}`;
              return http[methods[operation.method]]<Result>(url, {
                ...options,
                origin: normalized.origin,
                inter: `${normalized.sourceId}:${operationId}`
              });
            };
          }
        });
        groups.set(name, group);
      }
      return group;
    }
  });
  bySource.set(normalized.sourceId, { config: normalized, client });
  api.registerDisposable(() => {
    bySource?.delete(normalized.sourceId);
    if (bySource?.size === 0) clients.delete(api);
  });
  return client;
}
