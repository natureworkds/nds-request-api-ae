import type { QuasarNdsRequestSetup } from './quasar.js';
import { checkKeys, configError, record } from './core/foundation/guards.js';
export function validateSetup(value: unknown): asserts value is QuasarNdsRequestSetup {
  if (!record(value)) configError('Invalid Quasar request configuration');
  checkKeys(value, ['mode', 'configure']);
  if (value.mode === 'manual') {
    if (Object.hasOwn(value, 'configure')) configError('manual mode cannot contain configure');
  } else if ((value.mode !== undefined && value.mode !== 'default') || typeof value.configure !== 'function')
    configError('default mode requires configure');
}
