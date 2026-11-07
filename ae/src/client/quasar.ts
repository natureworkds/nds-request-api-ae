import type { BootCallback } from '@quasar/app-vite';
import type { NdsRequestConfig } from './core/types.js';
import { validateSetup } from './quasar-setup.js';

export type QuasarRequestContext = Parameters<BootCallback>[0] & { readonly signal: AbortSignal };
export type QuasarNdsRequestSetup =
  | {
      readonly mode?: 'default';
      readonly configure: (context: QuasarRequestContext) => NdsRequestConfig | Promise<NdsRequestConfig>;
    }
  | { readonly mode: 'manual'; readonly configure?: never };

/** Identity helper; validating a declaration never executes configure or reads a store. */
export function defineNdsRequestConfig<T extends QuasarNdsRequestSetup>(setup: T): T {
  validateSetup(setup);
  return setup;
}
