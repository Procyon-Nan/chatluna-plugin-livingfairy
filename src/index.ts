import { registerComputer } from './computer/index.js'
import { registerSettings } from './computer/routing.js'
import type { Context } from 'cordis'
import Schema from 'schemastery'

export const name = 'livingfairy'
export const inject = ['chatluna', 'routing', 'tools', 'permissions', 'chatluna_storage'] as const

export const Config = Schema.object({
    computer: Schema.object({
        requestTimeoutMs: Schema.natural().description('单次 helper 协议请求的超时，单位毫秒。')
    })
})

export type Config = ReturnType<typeof Config>

export function apply(ctx: Context, config: Config) {
    registerSettings(ctx, config)
    registerComputer(ctx, config.computer.requestTimeoutMs)
    ctx.logger.info('LivingFairy 已加载')
}
