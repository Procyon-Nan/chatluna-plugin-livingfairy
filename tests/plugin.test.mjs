import assert from 'node:assert/strict'
import test from 'node:test'
import { Context, FiberState } from 'cordis'
import * as fairy from 'chatluna-plugin-livingfairy'

for (const [label, config, expectedTools] of [
    ['默认启用', {}, ['computer_run']],
    ['关闭电脑操作', { computerUse: false }, []]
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
        assert.deepEqual(tools, expectedTools)
        await fiber.dispose()
        assert.equal(fiber.state, FiberState.DISPOSED)
    })
}
