/** Fixed host alias, supplied by the Quasar build, never resolved or executed by Node install. */
declare module '@/nds-request.config' {
  const setup: import('./quasar.js').QuasarNdsRequestSetup;
  export default setup;
}
