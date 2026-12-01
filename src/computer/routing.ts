import { legacyConfig, migrationPersisted, type RoutingMigration } from '@chatluna/routing'
import { Schema, type InferOutput } from '@chatluna/schema'
import type { Context } from 'cordis'

const fields = {
  computerUse: Schema.boolean().default(true).label('启用电脑操作')
    .description('允许当前会话的 bot 观察和操作实例所在的电脑。'),
  mode: Schema.enum(['window', 'desktop'] as const).default('desktop').label('Windows 操作模式')
    .description('desktop 操作整个桌面，window 按应用选择窗口。'),
  cursorStyle: Schema.enum(['hidden', 'system', 'highlight'] as const).default('highlight').label('截图光标')
    .description('highlight 突出指针热点，system 显示系统光标，hidden 隐藏光标。'),
}
const settings = Schema.object(fields).label('LivingFairy')

export type ComputerSettings = InferOutput<typeof settings>

declare module '@chatluna/routing' {
  interface RuleValueMap {
    livingfairy: ComputerSettings
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function migrateLegacy(config: Record<string, unknown>): RoutingMigration {
  return rule => {
    if (rule.id !== 'global') return
    const computer = record(config.computer) ? config.computer : {}
    const migrated: Partial<ComputerSettings> = {}
    if (config.computerUse !== undefined) migrated.computerUse = fields.computerUse.parse(config.computerUse)
    if (computer.mode !== undefined) migrated.mode = fields.mode.parse(computer.mode)
    if (computer.cursorStyle !== undefined) migrated.cursorStyle = fields.cursorStyle.parse(computer.cursorStyle)
    if (Object.keys(migrated).length === 0) return
    const current = rule.values.livingfairy
    rule.values.livingfairy = { ...migrated, ...(record(current) ? current : {}) }
  }
}

export function registerSettings(ctx: Context, config: Record<string, unknown>) {
  ctx.routing.define('livingfairy', {
    schema: settings,
    ui: { hidden: true },
    migrate: { 1: migrateLegacy({ ...config, ...legacyConfig(ctx) }) },
  })
  ctx.routing.view('livingfairy', { schema: settings, ui: { tab: 'rules.capabilities', order: 32 } })
  void cleanLegacySettings(ctx).catch(error => ctx.logger.warn('清理旧电脑操作配置失败：%s', error))
}

async function cleanLegacySettings(ctx: Context) {
  const id = ctx.fiber.entry?.options.id
  const runtime = ctx.get('chatluna_config')
  if (!id || !runtime || !await migrationPersisted(ctx, 'livingfairy') || ctx.fiber.uid === null) return
  const current = runtime.entry(id)?.config
  if (!current) return
  const { computerUse, computer, ...config } = current
  const nested = record(computer) ? computer : {}
  if (computerUse === undefined && nested.mode === undefined && nested.cursorStyle === undefined) return
  const { mode, cursorStyle, ...remaining } = nested
  if (Object.keys(remaining).length) config.computer = remaining
  await runtime.change({ id, options: { config }, by: 'system', reason: '迁移 LivingFairy 电脑操作设置' })
}
