import type { BootCallback } from '@quasar/app-vite';
import { validateSetup } from './quasar-setup.js';
import { ApiAbortError, ApiConfigError } from './errors.js';
import { ownDefaultInitialization, getNdsRequestState } from './runtime.js';
import { waitFor } from './core/guards.js';

type BootContext = Parameters<BootCallback>[0];
interface AppOwner {
  dispose?: () => void;
}
const apps = new WeakMap<object, AppOwner>();

/** Private owner. A manual/borrowed instance never enters this ownership path. */
export function createBootOwner() {
  let stopped = false,
    controller: AbortController | undefined,
    context: BootContext | undefined;
  let running: Promise<void> | undefined, release: (() => void) | undefined, cell: AppOwner | undefined;
  const dispose = () => {
    if (stopped) return;
    stopped = true;
    controller?.abort(
      new ApiAbortError('Boot ownership ended', { errorCode: 'API_ABORTED', context: { phase: 'init' } })
    );
    release?.();
    if (cell?.dispose === dispose) cell.dispose = undefined;
  };
  const run = (setup: unknown, provided: BootContext): Promise<void> => {
    if (stopped)
      return Promise.reject(
        new ApiAbortError('Boot disposed', { errorCode: 'API_ABORTED', context: { phase: 'init' } })
      );
    if (running) {
      if (context?.app !== provided.app)
        return Promise.reject(
          new ApiConfigError('Automatic boot cannot own defaults for multiple apps; use manual instances', {
            errorCode: 'API_ALREADY_INITIALIZED',
            context: { phase: 'init' }
          })
        );
      return running;
    }
    context = provided;
    controller = new AbortController();
    const signal = controller.signal;
    running = (async () => {
      if (typeof window === 'undefined' || typeof fetch !== 'function')
        throw new ApiConfigError('Quasar boot is client-only', {
          errorCode: 'API_PLATFORM_UNSUPPORTED',
          context: { phase: 'init' }
        });
      validateSetup(setup);
      if (setup.mode === 'manual') return;
      if (['ready', 'initializing'].includes(getNdsRequestState()))
        throw new ApiConfigError('Default already initialized; use automatic boot or manual mode', {
          errorCode: 'API_ALREADY_INITIALIZED',
          context: { phase: 'init' }
        });
      cell = apps.get(provided.app);
      if (!cell) {
        cell = {};
        apps.set(provided.app, cell);
        const registered = cell;
        provided.app.onUnmount(() => registered.dispose?.());
      }
      if (cell.dispose && cell.dispose !== dispose)
        throw new ApiConfigError('This app already has a pending boot owner', {
          errorCode: 'API_ALREADY_INITIALIZED',
          context: { phase: 'init' }
        });
      cell.dispose = dispose;
      const config = await waitFor(Promise.resolve(setup.configure(Object.freeze({ ...provided, signal }))), signal, {
        phase: 'init'
      });
      if (stopped || signal.aborted) throw signal.reason;
      const owned = ownDefaultInitialization(config, { signal });
      release = owned.dispose;
      await owned.promise;
      if (stopped || signal.aborted) {
        owned.dispose();
        throw signal.reason;
      }
    })().catch(error => {
      dispose();
      throw error;
    });
    return running;
  };
  return {
    run,
    dispose,
    get disposed() {
      return stopped;
    }
  };
}
