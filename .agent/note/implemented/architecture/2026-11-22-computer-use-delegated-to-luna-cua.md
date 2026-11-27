# Agent Note: Computer use delegated to luna-cua

Status: implemented

English | [中文](2026-11-22-computer-use-delegated-to-luna-cua.zh.md)

## Problem

LivingFairy needs to let the bot read the desktop, click, type and take screenshots. The execution primitives are Windows UIA traversal, `SendInput`, Windows Graphics Capture and WASAPI — native code with a process lifetime, a wire protocol and a policy layer. Building them inside this plugin would put a Rust/C++ workspace and a long-lived helper process inside a package that publishes to npm as plain ESM, and would tie every capability fix to a plugin release.

## Decision

LivingFairy delegates native desktop operations, the helper protocol and script execution to luna-cua. The first tool call opens a script cell through the public SDK in window or desktop mode. [ChatLuna integration](2026-11-28-chatluna-integration-in-livingfairy.md) covers tool registration, turns and permissions.

## Alternatives considered

**Implement desktop control inside LivingFairy.** This would couple a native build and helper lifecycle to a plugin distributed as ESM, and require another implementation of the execution policy.

**Call the adapter directly or wrap its tool.** Cordis manages service injection and disposal for a child plugin. Registering the child keeps one definition of the tool.

**Publish a dependency on a local checkout.** A semver dependency lets consumers install the package from a registry; a local link is useful only in the development workspace.

## Consequences

The helper starts on the first tool execution. Computer use requires a matching luna-cua backend. With `computerUse: false` the child is absent; with `computer.enableWrites: false` the tool remains available for observation.

## Verification

The package-entry tests check that the default configuration registers `computer_run` and disabling computer use registers no tool. Disposal was also checked against ChatLuna's tool registry: unloading LivingFairy removed the registration.
