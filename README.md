# LivingFairy

LivingFairy 是 LivingSystem 的 ChatLuna v2 插件，包名为 `chatluna-plugin-livingfairy`。它提供 `computer_run` 工具，供 bot 在当前回合内查看截图、操作窗口和发送键鼠输入。LivingFairy 接入 ChatLuna 的权限和回合生命周期；`@lunacua/core` 在本机执行桌面操作。

## 配置

| 键 | 用途 |
| --- | --- |
| `computerUse` | 默认开启；关闭后不注册 `computer_run`。 |
| `computer.mode` | Windows 操作模式。默认 `desktop`：按整桌面截图操作，包括桌面图标、开始菜单和任务栏。选 `window`：先从应用目录匹配目标，有窗口就使用，没有就启动并刷新目录。 |
| `computer.cursorStyle` | 截图中的光标：`highlight`（默认）在指针热点绘制带黑边和蓝色泛光的红箭头，`system` 显示系统光标，`hidden` 隐藏光标。 |
| `computer.requestTimeoutMs` | 指定单次 helper 请求的超时，单位毫秒。 |

默认配置支持从桌面双击启动器，再操作弹出的应用。若要按应用和窗口操作，将插件配置设为：

```yaml
computer:
  mode: window
```

模式由实例管理员选择。每种模式仍注册同一个 `computer_run`，只提供该模式的接口与操作说明。窗口模式的 `win.observe()` 自动返回窗口截图；全桌面模式由脚本显式返回截图。

开启 `computerUse` 后，ChatLuna 通过 `tool:computer_run` 授权，获准的工具调用可在当前模式内观察、启动应用和发送键鼠输入。LivingFairy 将截图以文件块传给 ChatLuna，并为 OpenAI 接口设置 `imageDetail: original`。

Windows x64 的执行器由 `@lunacua/win32-x64` 可选依赖提供，在首次运行电脑工具时启动。

## 发送截图

可以直接要求 bot「把当前桌面截图发给我」。在 `desktop` 模式下截取整桌面；`window` 模式下截取目标窗口。

每张工具截图都会保存到 ChatLuna 文件存储，并附带 `storage://` 地址。bot 观察图片后，可在回复中使用 `<img src="storage://实际返回的ID"/>` 发送选中的截图。日常操作的观察截图由工具返回给模型，聊天图片由 bot 在回复中发送。

需要启用 `@chatluna/storage-files` 和 ChatLuna 的图片回复能力。截图按存储服务的保留时间清理（默认 24 小时），关闭电脑操作会话后仍可在有效期内发送。

## 本地开发

使用 Node.js 24+ 和 Yarn 4。首次开发时，在模板项目根目录运行 `corepack yarn install`。以下命令均在插件目录 `external/livingfairy` 执行：

| 命令 | 用途 |
| --- | --- |
| `yarn build` | 检查类型，在 `lib/` 生成 ESM 入口和类型声明。 |
| `yarn dev` | 监听服务端 `src/`，保存后自动重新编译；按 Ctrl+C 结束。 |
| `yarn clean` | 删除整个 `lib/`，包括已从源码中移除的模块留下的产物。 |
| `yarn test` | 构建并检查插件注册与卸载、回合隔离、中断清理及截图输出。 |

在开发实例的插件树中添加 `chatluna-plugin-livingfairy` 后，可通过日志中的「LivingFairy 已加载」确认启用成功。`yarn dev` 只负责编译；在模板项目根目录使用 `yarn chatluna start --dir .` 启动实例，重新加载插件或重启实例以使用新产物。

## 发布

更新版本号与变更记录、通过测试后，在插件目录执行 `npm run pub`。脚本依次清理旧产物、重新构建，并将当前版本发布到 npm 公共仓库。只需核对发包内容时，构建后运行 `npm pack --dry-run`。

`@lunacua/core` 必须先于本包发布，否则安装时解析不到依赖。
