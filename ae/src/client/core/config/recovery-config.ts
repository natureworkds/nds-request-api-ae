import type { AuthConfig } from '../../auth-types.js';
import type { OriginConfig } from '../types.js';
import { record, checkKeys, configError, positive } from '../foundation/guards.js';
export function validateRecovery(auth: AuthConfig | undefined, origins: readonly OriginConfig[]): void {
  const recovery = auth?.recovery;
  if (recovery === undefined || recovery === false) return;
  if (!record(recovery)) configError('Invalid authentication recovery configuration');
  checkKeys(recovery, ['timeoutMs', 'refresh', 'replay', 'onFailure']);
  if (recovery.timeoutMs === undefined) configError('Refresh requires a finite explicit timeout');
  positive(recovery.timeoutMs, 1, 'auth.recovery.timeoutMs');
  if (
    typeof recovery.refresh !== 'function' ||
    (recovery.replay !== undefined && typeof recovery.replay !== 'function') ||
    (recovery.onFailure !== undefined && typeof recovery.onFailure !== 'function')
  )
    configError('Invalid recovery callback');
  const defaults = [
    auth?.provider,
    ...origins.map(o => {
      const selected = o.auth && o.auth !== 'none' ? o.auth.provider : undefined;
      return typeof selected === 'string' ? auth?.providers?.[selected]?.provider : selected || undefined;
    })
  ];
  if (defaults.some(provider => provider && !provider.context))
    configError('Default recovery providers require a readable and subscribable context');
}
