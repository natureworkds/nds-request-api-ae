import { authHeapFields } from './heap-auth-fields-v3.mjs';
export const streamHeapFields = Object.freeze({
  state: authHeapFields.state,
  hub: ['consumers', 'listeners', 'values', 'budget'],
  frame: ['value', 'release']
});
