import type { ApiErrorContext } from '../error-types.js';
import { ApiAbortError } from '../../errors.js';

export async function transport(
  url: URL,
  init: RequestInit,
  context: ApiErrorContext,
  beforeSend?: () => void
): Promise<Response> {
  const { default: ky } = await import('ky');
  return ky(url, {
    ...init,
    redirect: 'manual',
    retry: 0,
    timeout: false,
    throwHttpErrors: false,
    fetch: async (input, options) => {
      const request = new Request(input, { ...options, redirect: 'manual' });
      beforeSend?.();
      const response = await globalThis.fetch(request);
      if (
        response.type === 'opaqueredirect' ||
        ([301, 302, 303, 307, 308].includes(response.status) && response.headers.has('location'))
      ) {
        void response.body?.cancel().catch(() => {});
        throw new ApiAbortError('Redirect stopped; check the final endpoint or host proxy', {
          errorCode: 'API_REDIRECT_BLOCKED',
          context: { ...context, stage: 'inflight', redirect: { policy: 'deny', requestState: 'may-have-executed' } }
        });
      }
      return response;
    }
  });
}
