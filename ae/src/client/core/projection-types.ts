/** Private generated ABI; path-only checks, never a complete JSON Schema validator. */
export type ProjectionSelector =
  | { readonly kind: 'path'; readonly path: readonly string[] }
  | { readonly kind: 'map'; readonly fields: readonly (readonly [string, readonly string[]])[] };
export interface ProjectionGuard {
  readonly nullable: boolean;
  readonly nonNull: boolean;
  readonly optional: boolean;
  readonly children?: readonly (readonly [string, readonly ProjectionGuard[]])[];
}
export interface ProjectionPlan {
  readonly selector: ProjectionSelector;
  readonly branches: readonly ProjectionGuard[];
}
