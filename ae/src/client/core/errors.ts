export class ApiBusinessError extends Error {
  constructor(
    public readonly code: unknown,
    public readonly payload: unknown,
    message: string
  ) {
    super(message);
    this.name = 'ApiBusinessError';
  }
}
export class ApiHttpError extends Error {
  readonly status: number;
  constructor(
    public readonly response: Response,
    public readonly payload: unknown
  ) {
    super(`HTTP ${response.status} ${response.statusText}`.trim());
    this.name = 'ApiHttpError';
    this.status = response.status;
  }
}
export class RequestInitializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RequestInitializationError';
  }
}
export const abortError = () => new DOMException('Request cancelled', 'AbortError');
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
