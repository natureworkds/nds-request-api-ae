import type { HttpRequestOptions } from './types.js';
import type { OperationDescriptor } from './operation.js';
export function responseKind(
  response: Response,
  options: HttpRequestOptions,
  operation?: OperationDescriptor
): NonNullable<HttpRequestOptions['responseType']> {
  if (options.responseType) return options.responseType;
  if (response.ok && operation?.responseType) return operation.responseType;
  const media = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  const branches =
    operation?.responses?.[response.status] ??
    operation?.responses?.[`${Math.floor(response.status / 100)}XX`] ??
    operation?.responses?.DEFAULT;
  const declared =
    branches?.find(branch => branch.mediaType === media) ??
    branches?.find(
      branch => branch.mediaType === '*/*' || branch.mediaType === '' || branch.mediaType === media.split('/')[0] + '/*'
    );
  if (declared && !(declared.kind === 'void' && !response.ok)) return declared.kind;
  if (!media && branches?.[0]?.kind && branches[0].kind !== 'void') return branches[0].kind;
  return media.includes('json') ? 'json' : media.startsWith('text/') || !media ? 'text' : 'blob';
}
