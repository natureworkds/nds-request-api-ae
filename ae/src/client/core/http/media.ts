import type { HttpRequestOptions } from '../types.js';
import type { OperationDescriptor } from '../operations/operation.js';

/** Status selection is exact, range, then default; media selection is exact,
 * type wildcard, then global wildcard regardless of declaration order. */
export function responseBranch(response: Response, operation?: OperationDescriptor) {
  const branches =
    operation?.responses?.[response.status] ??
    operation?.responses?.[`${Math.floor(response.status / 100)}XX`] ??
    operation?.responses?.DEFAULT;
  const media = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  if (!media) return branches?.length === 1 ? branches[0] : undefined;
  return (
    branches?.find(branch => branch.mediaType === media) ??
    branches?.find(branch => branch.mediaType === media.split('/')[0] + '/*') ??
    branches?.find(branch => branch.mediaType === '*/*') ??
    branches?.find(branch => branch.mediaType === '')
  );
}
export function responseKind(
  response: Response,
  options: HttpRequestOptions,
  operation?: OperationDescriptor
): NonNullable<HttpRequestOptions['responseType']> {
  if (options.responseType) return options.responseType;
  if (response.ok && operation?.responseType) return operation.responseType;
  const media = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  const declared = responseBranch(response, operation);
  if (declared && !(declared.kind === 'void' && !response.ok)) return declared.kind;
  return media.includes('json') ? 'json' : media.startsWith('text/') || !media ? 'text' : 'blob';
}
