/** A6 design v1.0, 2026-11-02. Quasar-only declaration; core has no Quasar import. */
import type { BootCallback } from '@quasar/app-vite';
import type { NdsRequestConfig } from './request-api-ae-public-core.js';

export type QuasarRequestContext = Parameters<BootCallback>[0] & { readonly signal: AbortSignal };
export type QuasarNdsRequestSetup =
  | {
      readonly mode?: 'default';
      readonly configure: (context: QuasarRequestContext) => NdsRequestConfig | Promise<NdsRequestConfig>;
    }
  | { readonly mode: 'manual'; readonly configure?: never };
export declare function defineNdsRequestConfig<T extends QuasarNdsRequestSetup>(setup: T): T;
