# LivingFairy

LivingFairy 是 LivingSystem 的 ChatLuna v2 插件，包名为 `chatluna-plugin-livingfairy`。它通过 `@lunacua/core/chatluna` 注册一个工具 `computer_run`，供 bot 在当前回合内观察桌面、操作窗口并查看截图。子插件等待宿主的 `tools` 和 `permissions` 服务就绪后再注册。

## 配置

| 键 | 用途 |
| --- | --- |
| `computerUse` | 默认开启；关闭后不注册 `computer_run`。 |
| `computer.mode` | Windows 操作模式。默认 `window`：先从应用目录匹配目标，有窗口就使用，没有就启动并刷新目录。选 `desktop`：按整桌面截图操作，包括桌面图标、开始菜单和任务栏。 |
| `computer.enableWrites` | 默认开启；关闭后仍能观察，不能启动应用、激活窗口或发送输入。 |
| `computer.binaryPath` | 指定本机 `lunacua-helper` 可执行文件。 |
| `computer.requestTimeoutMs` | 指定单次 helper 请求的超时，单位毫秒。 |

例如，要让 bot 从桌面双击启动器，再操作弹出的应用，将插件配置设为：

```yaml
computer:
  mode: desktop
```

模式由实例管理员选择。每种模式仍注册同一个 `computer_run`，只提供该模式的接口与操作说明。窗口模式的 `win.observe()` 自动返回窗口截图；全桌面模式由脚本显式返回截图。

Windows x64 的默认执行器来自 `@lunacua/win32-x64` 可选依赖；本地开发也可用 `LUNA_HELPER_BIN` 指向自编译的 helper。`computer.binaryPath` 优先。helper 在首次运行电脑工具时启动。

## 本地开发

使用 Node.js 24+ 和 Yarn 4。首次开发时，在模板项目根目录运行 `corepack yarn install`。以下命令均在插件目录 `external/livingfairy` 执行：

| 命令 | 用途 |
| --- | --- |
| `yarn build` | 检查类型，在 `lib/` 生成 ESM 入口和类型声明。 |
| `yarn dev` | 监听服务端 `src/`，保存后自动重新编译；按 Ctrl+C 结束。 |
| `yarn clean` | 删除整个 `lib/`，包括已从源码中移除的模块留下的产物。 |
| `yarn test` | 构建并在独立 Cordis 上下文中测试插件的加载和卸载。 |

在开发实例的插件树中添加 `chatluna-plugin-livingfairy` 后，可通过日志中的「LivingFairy 已加载」确认启用成功。`yarn dev` 只负责编译；使用 `yarn start` 运行模板实例时，重新加载插件或重启实例以使用新产物。

## 发布

更新版本号与变更记录、通过测试后，在插件目录执行 `npm run pub`。脚本依次清理旧产物、重新构建，并将当前版本发布到 npm 公共仓库。只需核对发包内容时，构建后运行 `npm pack --dry-run`。

`@lunacua/core` 必须先于本包发布，否则安装时解析不到依赖。
