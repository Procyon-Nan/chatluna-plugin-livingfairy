# Agent Note: 由 LivingFairy 接入 ChatLuna

Status: implemented

[English](2026-11-28-chatluna-integration-in-livingfairy.md) | 中文

## 问题

把工具适配器放在 luna-cua 中，会让独立 SDK 的构建和发布需要读取 ChatLuna 私有仓库。适配器依赖的工具、授权和回合事件属于 ChatLuna。

## 决策

LivingFairy 注册 `computer_run`，通过 `tool:computer_run` 授权，按回合持有脚本会话，并把运行时图片转换为带原图精度选项的 ChatLuna 文件块。桌面脚本通过 `@lunacua/core/runtime` 执行；[原生桌面能力的归属](2026-11-22-computer-use-delegated-to-luna-cua.zh.md)保持不变。

## 考虑过的方案

**把适配器保留在 SDK 的可选入口。** 单独的导入路径能隔离用户导入的代码，但 SDK 的构建、测试和发布仍需要 ChatLuna。

## 影响

ChatLuna 的接口变化在 LivingFairy 中处理。插件直接依赖 SDK 的公开运行时，保留既有的工具名称、配置、权限等级、跨回合清理及截图行为。
