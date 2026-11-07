/** @type {Parameters<typeof import('@quasar/app-vite').defineIndexScript>[0]} */
const extension = api => {
  api.compatibleWith('@quasar/app-vite', '3.10.2');
  api.compatibleWith('quasar', '2.35.0');
  api.compatibleWith('vue', '3.5.34');
  api.extendQuasarConf(registerBoot);
  api.extendViteConf(conf => {
    // Keep all SDK entries on one physical module graph, including the boot's
    // private ownership lease. Do not embed another default in a prebundle.
    conf.optimizeDeps ??= {};
    conf.optimizeDeps.exclude = [
      ...new Set([...(conf.optimizeDeps.exclude ?? []), 'quasar-app-extension-nds-request-api'])
    ];
  });
  api.beforeDev(async () => {
    await inspectHostConfig(api);
  });
  api.beforeBuild(async () => {
    await inspectHostConfig(api);
  });
};
export default extension;
import { registerBoot } from './runtime/extension-boot.js';
import { inspectHostConfig } from './runtime/host-config.js';
