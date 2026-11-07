import { ensureHostConfig } from './runtime/host-config.js';
/** @type {Parameters<typeof import('@quasar/app-vite').defineInstallScript>[0]} */
const install = async api => {
  const result = await ensureHostConfig(api);
  api.logger.log(`[nds-api] ${result.created ? '已创建运行期模板' : '保留已有运行期配置'}：${result.file}`);
  api.logger.log(
    '[nds-api] 模板需填写实际origin/认证来源；开发期生成使用nds-api init/pull/apply，安装不自动生成接口。'
  );
};
export default install;
