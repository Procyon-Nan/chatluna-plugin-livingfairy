# LivingFairy

LivingFairy 是 LivingSystem 的 ChatLuna v2 插件，包名为 `chatluna-plugin-livingfairy`。它提供 `computer_run` 工具，供 bot 在当前回合内查看截图、操作窗口和发送键鼠输入。LivingFairy 接入 ChatLuna 的权限和回合生命周期；`@lunacua/core` 在本机执行桌面操作。

## 配置

| 键 | 用途 |
| --- | --- |
| `computerUse` | 默认开启；关闭后不注册 `computer_run`。 |
| `computer.mode` | Windows 操作模式。默认 `window`：先从应用目录匹配目标，有窗口就使用，没有就启动并刷新目录。选 `desktop`：按整桌面截图操作，包括桌面图标、开始菜单和任务栏。 |
| `computer.enableWrites` | 默认开启；关闭后仍能观察，不能启动应用、激活窗口或发送输入。 |
| `computer.cursorStyle` | 截图中的光标：`hidden`（默认）隐藏，`system` 显示系统光标，`highlight` 在指针热点绘制带黑边和蓝色泛光的红箭头。 |
| `computer.binaryPath` | 指定本机 `lunacua-helper` 可执行文件。 |
| `computer.requestTimeoutMs` | 指定单次 helper 请求的超时，单位毫秒。 |

例如，要让 bot 从桌面双击启动器，再操作弹出的应用，将插件配置设为：

```yaml
computer:
  mode: desktop
```

模式由实例管理员选择。每种模式仍注册同一个 `computer_run`，只提供该模式的接口与操作说明。窗口模式的 `win.observe()` 自动返回窗口截图；全桌面模式由脚本显式返回截图。

ChatLuna 通过 `tool:computer_run` 授权，获准的工具调用可在当前模式和读写设置内操作。LivingFairy 将截图以文件块传给 ChatLuna，并为 OpenAI 接口设置 `imageDetail: original`。

Windows x64 的默认执行器来自 `@lunacua/win32-x64` 可选依赖；本地开发也可用 `LUNA_HELPER_BIN` 指向自编译的 helper。`computer.binaryPath` 优先。helper 在首次运行电脑工具时启动。

## 本地开发

使用 Node.js 24+ 和 Yarn 4。首次开发时，在模板项目根目录运行 `corepack yarn install`。以下命令均在插件目录 `external/livingfairy` 执行：

| 命令 | 用途 |
| --- | --- |
| `yarn build` | 检查类型，在 `lib/` 生成 ESM 入口和类型声明。 |
| `yarn dev` | 监听服务端 `src/`，保存后自动重新编译；按 Ctrl+C 结束。 |
| `yarn clean` | 删除整个 `lib/`，包括已从源码中移除的模块留下的产物。 |
| `yarn test` | 构建并检查插件注册与卸载、回合隔离、中断清理及截图输出。 |

在开发实例的插件树中添加 `chatluna-plugin-livingfairy` 后，可通过日志中的「LivingFairy 已加载」确认启用成功。`yarn dev` 只负责编译；使用 `yarn start` 运行模板实例时，重新加载插件或重启实例以使用新产物。

## 发布

更新版本号与变更记录、通过测试后，在插件目录执行 `npm run pub`。脚本依次清理旧产物、重新构建，并将当前版本发布到 npm 公共仓库。只需核对发包内容时，构建后运行 `npm pack --dry-run`。

`@lunacua/core` 必须先于本包发布，否则安装时解析不到依赖。
