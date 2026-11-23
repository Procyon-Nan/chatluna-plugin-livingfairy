# Agent Note: Computer use delegated to luna-cua

Status: implemented

English | [中文](2026-11-22-computer-use-delegated-to-luna-cua.zh.md)

## Problem

LivingFairy needs to let the bot read the desktop, click, type and take screenshots. The execution primitives are Windows UIA traversal, `SendInput`, Windows Graphics Capture and WASAPI — native code with a process lifetime, a wire protocol and a policy layer. Building them inside this plugin would put a Rust/C++ workspace and a long-lived helper process inside a package that publishes to npm as plain ESM, and would tie every capability fix to a plugin release.

## Decision

LivingFairy registers `@lunacua/core/chatluna` as a Cordis child plugin when `computerUse` is enabled and forwards the nested `computer` config using the child's schema. The child waits for the host's `tools` and `permissions` services and manages the `computer_run` tool, turn sessions and `lunacua/dispatch` events. ChatLuna authorizes each call through `tool:computer_run`; operations inside the call require no additional user approval.

## Alternatives considered

**Implement desktop control inside LivingFairy.** This would couple a native build and helper lifecycle to a plugin distributed as ESM, and require another implementation of the execution policy.

**Call the adapter directly or wrap its tool.** Registering a child lets Cordis manage service injection and disposal. A second tool definition would duplicate the contract that luna-cua supplies to ChatLuna.

**Publish a dependency on a local checkout.** A semver dependency lets consumers install the package from a registry; a local link is useful only in the development workspace.

## Consequences

The helper starts on the first tool execution. Computer use requires a matching luna-cua backend. With `computerUse: false` the child is absent; with `computer.enableWrites: false` the tool remains available for observation.

## Verification

The package-entry tests check that the default configuration registers `computer_run` and disabling computer use registers no tool. Disposal was also checked against ChatLuna's tool registry: unloading LivingFairy removed the registration.
