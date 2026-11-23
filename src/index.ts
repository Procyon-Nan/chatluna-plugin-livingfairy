import * as ComputerUse from '@lunacua/core/chatluna'
import type { Context } from 'cordis'
import Schema from 'schemastery'

export const name = 'livingfairy'
export const inject = ['chatluna'] as const

export const Config = Schema.object({
    computerUse: Schema.boolean()
        .default(true)
        .description('让 bot 操作这台电脑：读窗口、点击、输入和截图。'),
    computer: ComputerUse.Config
})

export type Config = ReturnType<typeof Config>

export function apply(ctx: Context, config: Config) {
    if (config.computerUse) ctx.plugin(ComputerUse, config.computer)
    ctx.logger.info('LivingFairy 已加载')
}
