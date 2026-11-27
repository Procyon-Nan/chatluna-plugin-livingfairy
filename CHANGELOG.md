## 2026-11-28 version:0.0.1

- pending: 插件通过 `@lunacua/core/runtime` 执行桌面脚本，自行管理 ChatLuna 工具、权限、回合和截图输出，保留原有工具名称与配置。
- pending: 说明 `computer.mode` 的窗口与全桌面用法，并验证 LivingFairy 将所选模式传给子插件。默认窗口模式从应用目录匹配目标，选择 `desktop` 后提供整桌面截图与输入。

- pending: 初始化 LivingFairy 独立插件工作区，提供 TypeScript 构建、监听、测试和发布脚本。
- pending: 通过 Cordis 子插件注册 `@lunacua/core/chatluna` 的 `computer_run`，复用其配置结构，支持关闭电脑操作或禁用写入。
- pending: 添加开关和注册验证，更新使用说明及能力归属的双语设计记录。
- pending: 同步电脑操作的授权说明：ChatLuna 在调用工具前授权，调用内不再请求应用审批。
