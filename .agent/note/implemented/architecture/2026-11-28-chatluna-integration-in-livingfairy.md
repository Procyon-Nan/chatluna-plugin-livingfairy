# Agent Note: ChatLuna integration in LivingFairy

Status: implemented

English | [中文](2026-11-28-chatluna-integration-in-livingfairy.zh.md)

## Problem

Packaging the tool adapter in luna-cua makes the standalone SDK depend on access to the private ChatLuna repository for builds and releases. The tools, permissions and turn events used by the adapter belong to ChatLuna.

## Decision

LivingFairy registers `computer_run`, requests `tool:computer_run` permission, assigns each script cell to a turn, and converts runtime images into ChatLuna file blocks with the original-detail option. Scripts run through `@lunacua/core/runtime`; [ownership of native desktop operations](2026-11-22-computer-use-delegated-to-luna-cua.md) stays with luna-cua.

## Alternatives considered

**Keep an optional adapter entry point in the SDK.** Separate imports would isolate the code loaded by consumers, while SDK builds, tests and releases would still require ChatLuna.

## Consequences

LivingFairy handles changes to ChatLuna interfaces. The plugin depends directly on the public SDK runtime and retains the existing tool name, configuration, permission level, turn cleanup and screenshot behavior.
