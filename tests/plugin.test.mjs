import assert from 'node:assert/strict'
import test from 'node:test'
import { Context, FiberState } from 'cordis'
import * as computerUse from '@lunacua/core/chatluna'
import * as fairy from 'chatluna-plugin-livingfairy'

for (const [label, config, mode] of [
    ['默认按窗口操作', {}, 'window'],
    ['按整桌面操作', { computer: { mode: 'desktop' } }, 'desktop'],
    ['关闭电脑操作', { computerUse: false }, null]
]) {
    test(label, async (t) => {
        const ctx = new Context()
        t.after(() => ctx.fiber.dispose())
        const tools = []
        ctx.provide('chatluna', {})
        ctx.provide('tools', { define: ({ name }) => tools.push(name) })
        ctx.provide('permissions', { define() {} })

        const fiber = await ctx.plugin(fairy, config)
        assert.equal(fiber.state, FiberState.ACTIVE)
        assert.deepEqual(tools, mode ? ['computer_run'] : [])
        const children = Array.from(ctx.registry.get(computerUse)?.fibers ?? [])
        assert.deepEqual(children.map(child => child.config.mode), mode ? [mode] : [])
        await fiber.dispose()
        assert.equal(fiber.state, FiberState.DISPOSED)
    })
}
