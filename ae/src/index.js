/** @type {Parameters<typeof import('@quasar/app-vite').defineIndexScript>[0]} */
const extension = api => {
  api.compatibleWith('@quasar/app-vite', '3.10.2');
  api.compatibleWith('quasar', '2.35.0');
  api.compatibleWith('vue', '3.5.34');
  api.extendQuasarConf(conf => {
    const entry = '~quasar-app-extension-nds-request-api/src/runtime/boot.register.ts';
    conf.boot ??= [];
    if (!conf.boot.includes(entry)) conf.boot.push(entry);
  });
};
export default extension;
