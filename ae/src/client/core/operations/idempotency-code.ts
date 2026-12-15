/** Controlled protocol codes stay HTTP failures, never generic business-code guessing. */
export function idempotencyCode(status: number, body: unknown): { code?: string } {
  if (!body || typeof body !== 'object') return {};
  const code = Reflect.get(body, 'code');
  const known =
    status === 400
      ? ['IDEMPOTENCY_KEY_REQUIRED', 'IDEMPOTENCY_KEY_INVALID']
      : status === 409
        ? [
            'IDEMPOTENCY_KEY_CONFLICT',
            'IDEMPOTENCY_IN_PROGRESS',
            'IDEMPOTENCY_KEY_EXPIRED',
            'IDEMPOTENCY_RESULT_UNKNOWN'
          ]
        : [];
  return typeof code === 'string' && known.includes(code) ? { code } : {};
}
