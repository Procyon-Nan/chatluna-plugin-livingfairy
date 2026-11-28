import assert from 'node:assert/strict'
import test from 'node:test'
import { Context, FiberState } from 'cordis'
import * as fairy from 'chatluna-plugin-livingfairy'

for (const [label, config, mode] of [
    ['默认按整桌面操作', {}, 'desktop'],
    ['按窗口操作', { computer: { mode: 'window' } }, 'window'],
    ['关闭电脑操作', { computerUse: false }, null]
]) {
    test(label, async (t) => {
        const ctx = new Context()
        t.after(() => ctx.fiber.dispose())
        const tools = []
        ctx.provide('chatluna', {})
        ctx.provide('tools', { define: tool => tools.push(tool) })
        ctx.provide('permissions', { define() {} })
        ctx.provide('chatluna_storage', {})

        const fiber = await ctx.plugin(fairy, config)
        assert.equal(fiber.state, FiberState.ACTIVE)
        assert.deepEqual(tools.map(tool => tool.name), mode ? ['computer_run'] : [])
        if (mode) {
            assert.match(tools[0].description, mode === 'window' ? /computer\.apps/ : /desktop\.get_screenshot/)
            assert.match(tools[0].description, /small red arrow/)
        }
        await fiber.dispose()
        assert.equal(fiber.state, FiberState.DISPOSED)
    })
}
