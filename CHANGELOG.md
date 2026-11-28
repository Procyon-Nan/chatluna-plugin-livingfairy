## 2026-11-28 version:0.1.0

- pending: 更新插件版本至 0.1.0，提供本机电脑操作、截图分享和 ChatLuna 权限与回合管理；默认使用全桌面模式和高亮光标，回填历史变更的提交哈希。

## 2026-11-28 version:0.0.1

- ee904b6: 集中管理默认值，精简截图转换流程并直接传播存储错误，修正文档中的实例启动命令，忽略本地 CodeGraph 索引。
- ee904b6: 默认使用全桌面模式和高亮光标，同步默认配置、运行时参数及光标提示词。
- ee904b6: 统一 npm 与 Cordis 的中英文插件描述，说明 bot 在实例所在电脑上观察桌面和操作应用的能力。
- ee904b6: 为电脑截图提供 ChatLuna 文件存储地址，支持 bot 在聊天回复中发送原图；保留原图精度和操作回执，补充多图验证。
- ee904b6: 移除 `computer.binaryPath` 配置，使用 luna-cua 的默认执行器解析；仅向运行时传递插件支持的配置项。
- ee904b6: 移除 `computer.enableWrites` 配置；开启 `computerUse` 后允许电脑操作，工具调用继续由 ChatLuna 权限系统授权。
- 6ac9574: 插件通过 `@lunacua/core/runtime` 执行桌面脚本，自行管理 ChatLuna 工具、权限、回合和截图输出，保留原有工具名称与配置。
- fe40dd5: 说明 `computer.mode` 的窗口与全桌面用法，并验证 LivingFairy 将所选模式传给子插件。默认窗口模式从应用目录匹配目标，选择 `desktop` 后提供整桌面截图与输入。

- 294b2be: 初始化 LivingFairy 独立插件工作区，提供 TypeScript 构建、监听、测试和发布脚本。
- 294b2be: 通过 Cordis 子插件注册 `@lunacua/core/chatluna` 的 `computer_run`，复用其配置结构，支持关闭电脑操作或禁用写入。
- 294b2be: 添加开关和注册验证，更新使用说明及能力归属的双语设计记录。
- 58e85a8: 同步电脑操作的授权说明：ChatLuna 在调用工具前授权，调用内不再请求应用审批。
