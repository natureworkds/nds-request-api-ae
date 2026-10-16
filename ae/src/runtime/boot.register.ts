import { defineBoot } from '#q-app';
import { runtimeVersion } from 'quasar-app-extension-nds-request-api';
export default defineBoot(({ app }) => {
  app.provide('nds-request-runtime-version', runtimeVersion);
});
