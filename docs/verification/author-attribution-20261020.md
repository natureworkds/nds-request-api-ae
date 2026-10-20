# 提交署名调整记录

日期：2026-10-20。用途：保存用户指定的提交身份及旧、新标识映射，方便沿用历史验收记录。当前不是新的协议、产品或发行验收。

用户要求采用 natureworkds，并提供邮箱 natureworkds@gmail.com。本次更正 12 个本仓实施提交的作者和提交者，包括初始化提交；保留说明、日期/时区、源码树及父子关系，只有身份和依赖它的提交标识改变。请求仓库 main 的初始化提交也随之变化，新的标识见 [结构化映射](./author-attribution-20261020.json)。旧验收材料保留原 SHA，通过映射寻找相同内容的新提交。

修改前两仓的分支/标签已保存为可验证 Git bundle，私下位于 F:/frameupdate/.workbuddy/nds-execution/author-rewrite-20261020/，不上传。已逐提交核对改写字段与内容树，main/dev 原内容不变，不再含旧实施身份；未修改产品功能或旧源仓库。映射中的 after 是纯署名改写检查点，本记录随后产生的新提交另算。

本仓本地 Git 身份设为 natureworkds <natureworkds@gmail.com>；未改全局设置。Mac 必须按 [交接清单](../tasks/mac-handoff.md) 再设本地身份。GitHub 邮箱关联是否生效取决于账号验证情况，本记录不声称已验证邮箱归属。

远端仅按已读取的旧 SHA 用 --force-with-lease 更新明确分支；存在远端新提交时不得覆盖。已克隆者须先保存工作，再迁移到新历史；Mac 尚未克隆时直接取得最新 dev，避免合回旧提交。
