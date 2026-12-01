import assert from 'node:assert/strict'
import test from 'node:test'
import { Context, FiberState } from 'cordis'
import Routing from '@chatluna/routing'
import Tools, { resolveToolSpec } from '@chatluna/tool'
import * as fairy from 'chatluna-plugin-livingfairy'
import { DesktopCell } from '@lunacua/core/runtime'
import { registerSettings } from '../lib/computer/routing.js'

async function instance(t, config = {}) {
    const ctx = new Context()
    t.after(() => ctx.fiber.dispose())
    ctx.provide('chatluna', {})
    ctx.provide('permissions', { define() {} })
    ctx.provide('chatluna_storage', {})
    await ctx.plugin(Routing)
    await ctx.plugin(Tools)
    const plugin = await ctx.plugin(fairy, config)
    assert.equal(plugin.state, FiberState.ACTIVE)
    return { ctx, plugin }
}

test('会话能力决定工具列表和调用；私聊和群聊可分别配置', async t => {
    const { ctx, plugin } = await instance(t)
    const dm = { options: { location: { isDirect: true } } }
    const group = { options: { location: { guild: 'group', isDirect: false } } }
    const tool = agent => ctx.tools.list(agent).find(tool => tool.name === 'computer_run')
    const namespace = ctx.routing.namespace('livingfairy')
    const views = ctx.routing.views().filter(view => view.ns === 'livingfairy')
    assert.equal(namespace.hidden, true)
    assert.deepEqual(views.map(view => [view.tab, view.schema, !!view.hidden]), [
        ['rules.capabilities', namespace.schema, false],
    ])
    assert.match(resolveToolSpec(tool(dm), dm).description, /desktop\.get_screenshot/)
    await ctx.routing.patch('global', 'livingfairy', { computerUse: false })
    await ctx.routing.patch('global-private', 'livingfairy', { computerUse: true, mode: 'window', cursorStyle: 'hidden' })
    const description = resolveToolSpec(tool(dm), dm).description
    assert.match(description, /computer\.apps/)
    assert.doesNotMatch(description, /desktop\.get_screenshot|small red arrow/)
    assert.equal(tool(group), undefined)
    const result = await ctx.tools.execute({ name: 'computer_run', agent: group, args: { code: '1' } })
    assert.equal(result.error.code, 'NOT_VISIBLE')
    await plugin.dispose()
    assert.equal(tool(dm), undefined)
    assert.equal(ctx.routing.namespace('livingfairy'), undefined)
})

test('旧实例开关和显示设置迁移到全局，重新加载保留管理员修改', async t => {
    const old = { computerUse: false, computer: { mode: 'window', cursorStyle: 'system', requestTimeoutMs: 2500 } }
    const { ctx, plugin } = await instance(t, old)
    assert.deepEqual(ctx.routing.get({}, 'livingfairy'), { computerUse: false, mode: 'window', cursorStyle: 'system' })
    await ctx.routing.patch('global', 'livingfairy', { computerUse: true, mode: 'desktop' })
    await plugin.dispose()
    await ctx.plugin(fairy, old)
    assert.deepEqual(ctx.routing.get({}, 'livingfairy'), { computerUse: true, mode: 'desktop', cursorStyle: 'system' })
})

test('获准的调用使用本回合模式、光标和实例超时，审批期间关闭则拒绝执行', async t => {
    const { ctx } = await instance(t, { computer: { requestTimeoutMs: 2500 } })
    const agent = { id: 'dm', options: { location: { isDirect: true } } }
    await ctx.routing.patch('global-private', 'livingfairy', { mode: 'window', cursorStyle: 'system' })
    let calls = 0
    t.mock.method(DesktopCell, 'open', async options => {
        assert.deepEqual([options.mode, options.cursorStyle, options.requestTimeoutMs], ['window', 'system', 2500])
        return { async run() { calls++; return { content: [] } }, async close() {} }
    })
    await ctx.serial('agent/before-turn', { agent, turn: 1, signal: new AbortController().signal })
    await ctx.routing.patch('global-private', 'livingfairy', { mode: 'desktop' })
    const execute = () => ctx.tools.execute({ name: 'computer_run', agent, turn: 'dm:1', args: { code: '1' } })
    ctx.on('chatluna/tool-authorize', async () => {
        if (calls === 1) await ctx.routing.patch('global-private', 'livingfairy', { computerUse: false })
        return { ok: true }
    })
    assert.equal((await execute()).ok, true)
    assert.match((await execute()).error.message, /disabled for this conversation/)
    assert.equal(calls, 1)
})

test('路由设置持久化后清理旧键，保留实例超时', async () => {
    const saved = Promise.withResolvers()
    const old = { computerUse: false, computer: { cursorStyle: 'system', requestTimeoutMs: 2400 } }
    let update
    const routing = { define() {}, view() {}, versionOf: () => 1, whenMigrationsPersisted: () => saved.promise }
    const runtime = {
        idOf: () => 'rules',
        entry: id => ({ config: id === 'rules' ? { versions: { livingfairy: 1 } } : old }),
        change: change => { update = change },
    }
    registerSettings({
        fiber: { uid: 1, entry: { options: { id: 'fairy', config: old } } },
        routing, get: key => key === 'routing' ? routing : runtime,
    }, {})
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(update, undefined)
    saved.resolve()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(update.id, 'fairy')
    assert.deepEqual(update.options.config, { computer: { requestTimeoutMs: 2400 } })
})
