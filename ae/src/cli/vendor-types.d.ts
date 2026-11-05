/** Narrow declaration for the pinned converter's Promise API, validated by actual fixtures. */
declare module 'swagger2openapi' {
  export function convertObj(
    input: Record<string, unknown>,
    options: Record<string, unknown>
  ): Promise<{ openapi: Record<string, unknown> }>;
}
