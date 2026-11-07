/** @type {Parameters<typeof import('@quasar/app-vite').defineUninstallScript>[0]} */
const uninstall = api => {
  api.logger.log('[nds-api] 已停止扩展装配；运行期配置、生成API、基线和报告保留。卸包前请由宿主处理仍引用本包的代码。');
};
export default uninstall;
