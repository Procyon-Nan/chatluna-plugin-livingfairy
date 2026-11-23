# Agent Note: 电脑操作能力交由 luna-cua 实现

Status: implemented

[English](2026-11-22-computer-use-delegated-to-luna-cua.md) | 中文

## 问题

LivingFairy 要让 bot 读桌面、点击、输入、截图。这些执行原语是 Windows 上的 UIA 遍历、`SendInput`、Windows Graphics Capture 与 WASAPI，属于带进程生命周期、线协议和策略判定的原生代码。把这些放进插件里，等于在一个只发布纯 ESM 的 npm 包里塞进 Rust/C++ 工作区与常驻 helper 进程，而且每修一处能力都要发一次插件版本。

## 决策

`computerUse` 开启时，LivingFairy 将 `@lunacua/core/chatluna` 注册为 Cordis 子插件，复用子插件的配置 Schema 转发 `computer`。子插件等待宿主的 `tools` 和 `permissions` 服务就绪，负责 `computer_run` 工具、回合会话及 `lunacua/dispatch` 事件。ChatLuna 通过 `tool:computer_run` 统一授权，每次调用内的应用操作无需另行审批。

## 考虑过的方案

**在 LivingFairy 内实现桌面控制。** 以 ESM 发布的插件需要同时维护原生构建、helper 生命周期和另一份执行策略。

**直接调用适配器或包装工具。** 作为子插件注册时，Cordis 管理服务注入和卸载。重新定义工具会重复维护 luna-cua 已经提供给 ChatLuna 的契约。

**发布对本地检出的依赖。** 使用语义化版本能让用户从包注册表安装；本地链接仅用于开发工作区。

## 影响

首次执行工具时启动 helper，电脑操作依赖与平台匹配的 luna-cua 后端。`computerUse: false` 关闭整个子插件；`computer.enableWrites: false` 保留工具的观察能力。

## 验证

包入口测试检查默认配置注册 `computer_run`，关闭电脑操作后不注册工具。使用 ChatLuna 工具注册表验证了卸载：卸载 LivingFairy 后该注册项被移除。
