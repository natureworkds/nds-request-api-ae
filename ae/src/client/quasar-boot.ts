import setup from '@/nds-request.config';
import type { BootCallback } from '@quasar/app-vite';
import { createBootOwner } from './quasar-owner.js';
import { ApiError } from './errors.js';

interface Hot {
  accept(dependency: string, callback: (module: { default: unknown } | undefined) => void): void;
  dispose(callback: () => void): void;
  invalidate(message: string): void;
}
const hot = (import.meta as ImportMeta & { readonly hot?: Hot }).hot;
let owner = createBootOwner(),
  context: Parameters<BootCallback>[0] | undefined;
const mode = setup.mode ?? 'default';
const boot: BootCallback = async provided => {
  context = provided;
  await owner.run(setup, provided);
};
if (hot) {
  (import.meta as ImportMeta & { readonly hot: Hot }).hot.dispose(() => owner.dispose());
  (import.meta as ImportMeta & { readonly hot: Hot }).hot.accept('@/nds-request.config', module => {
    owner.dispose();
    owner = createBootOwner();
    const next = module?.default;
    if (next && typeof next === 'object' && (('mode' in next ? next.mode : undefined) ?? 'default') !== mode) {
      hot.invalidate('nds-api mode changed; rerun host boot order');
      return;
    }
    const current = owner;
    if (context)
      void current.run(next, context).catch(error => {
        if (current !== owner || (current.disposed && ApiError.is(error, 'abort'))) return;
        console.error('[nds-api] boot failed', ApiError.is(error) ? error.toJSON() : { message: 'Invalid host setup' });
        hot.invalidate('nds-api configure failed');
      });
  });
}
export default boot;
