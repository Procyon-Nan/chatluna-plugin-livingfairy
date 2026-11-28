import type {} from '@chatluna/agent'
import type { ChatBlock } from '@chatluna/message'
import { Schema as ToolSchema } from '@chatluna/schema'
import type {} from '@chatluna/storage-files'
import type {} from '@chatluna/tool'
import type { Context } from 'cordis'
import Schema from 'schemastery'

import type { CursorStyle, DispatchEvent } from '@lunacua/core'
import { DesktopCell, type CellResult, type DesktopCellOptions } from '@lunacua/core/runtime'
import { DesktopTurns } from './turns.js'

export const name = 'livingfairy-computer'
export const inject = ['tools', 'permissions', 'chatluna_storage'] as const

declare module 'cordis' {
  interface Events {
    'lunacua/dispatch'(event: DispatchEvent): void
  }
}

type ComputerConfig = Pick<DesktopCellOptions, 'mode' | 'requestTimeoutMs' | 'cursorStyle'>
const defaults = { mode: 'desktop', cursorStyle: 'highlight' } as const

export const Config: Schema<ComputerConfig> = Schema.object({
  mode: Schema.union(['window', 'desktop'] as const).default(defaults.mode).description('Windows 操作模式：按窗口操作，或使用整桌面截图与键鼠。'),
  cursorStyle: Schema.union<Schema<CursorStyle>>([
    Schema.const<CursorStyle>('hidden').description('隐藏'),
    Schema.const<CursorStyle>('system').description('系统光标'),
    Schema.const<CursorStyle>('highlight').description('醒目标记'),
  ]).default(defaults.cursorStyle).description('模型截图中的光标样式，对窗口和全桌面模式均生效。醒目标记突出实际指针位置。'),
  requestTimeoutMs: Schema.natural().description('单次 helper 协议请求的超时，单位毫秒。'),
})

const guidance = {
  window: [
    'Start with the application catalog. For example, var apps=await computer.apps(); var app=apps.find(a=>/replace-with-target/i.test(a.id+" "+a.displayName)). Filter in JavaScript; if the target is ambiguous, print only matching names and IDs.',
    'Choose the relevant window from app.windows. If app.windows is empty, run var id=app.id; await app.launch(); app=(await computer.apps()).find(a=>a.id===id). Use the refreshed app.windows. If the app is still opening, refresh again without relaunching. Use computer.windows() to inspect open windows or recover a known window.',
    'Activate a background target with await win.activate(). Observe it with var view=await win.observe(); window screenshots are displayed automatically. For tree only, use var view=await win.observe({tree:true,screenshot:false}); nodeRepl.write(view.tree).',
    'Inspect the observation before acting. In the next cell, perform one action using a pixel or element ID from that observation and refresh immediately: await view.click({x,y}); view=await win.observe(). Reobserve before retrying. Use view.scroll({x,y,deltaX,deltaY}) in wheel notches or view.drag([{x,y},...]) in window screenshot pixels.',
    'For window keyboard input, observe with {tree:true} and inspect view.keyboard.element before view.press(key). Use view.type(text) when view.keyboard.canType is true (1–256 printable characters; use press for control keys).',
    'When a double-click opens another app, use var r=await view.click({x,y,clickCount:2,expectApp:name}); expectApp is the destination app, optional if unknown. Find the focused window matching r.handoffWindowId in await computer.windows() and observe it. If the handoff is unconfirmed, inspect the window list before taking further action.',
  ],
  desktop: [
    'Use the host-provided desktop client. Define screen once, inspect the desktop before acting, then reuse await screen() across calls:\nvar screen=async()=>{const [s]=await desktop.get_screenshot(); nodeRepl.write(`Screenshot: ${s.width} × ${s.height} px`); await nodeRepl.emitImage(s.data_url)}; await screen()',
    'Coordinates are pixels relative to the latest screenshot, which combines the visible monitors. The top-left pixel is (0,0); the bottom-right is (width-1,height-1). Use this pixel range, not a normalized 0–1000 scale. Take a new screenshot after the display layout changes. Input goes to the current focus. Inspect the visible result before continuing if the application is still updating.',
    'Aim for the center of the visible target. To double-click and see the result: await desktop.click({x,y,click_count:2}); await screen(). Omit click_count for a single click. If the expected change is absent, locate the target again in the new screenshot before retrying; a sent receipt only confirms input dispatch.',
    'Use desktop.move({x,y}) for hover and desktop.scroll({x,y,delta_x,delta_y}) to scroll (120 per notch). The cursor stays where you move it. Await each action.',
    'Use desktop.drag({path}) for a stroke through screenshot pixels. To inspect during a drag, use var h=desktop.drag_handle(); await h.start({x,y}); await h.move_to({x,y}); await h.end() when finished.',
    'Use desktop.press_key({key}) for a key or a plus-separated chord, desktop.type_text({text}) to type, and desktop.paste({text}) to paste via the clipboard. Close the desktop client with await desktop.close() when finished. On physical Escape, a closed session or failed cleanup, stop and report it.',
  ],
}

async function toToolResult(ctx: Context, result: CellResult) {
  const content: ChatBlock[] = []
  let screenshot = 0
  for (const block of result.content) {
    if (block.type === 'text') {
      content.push(block)
      continue
    }
    screenshot++
    const stored = await ctx.chatluna_storage.createTempFile(
      Buffer.from(block.data, 'base64'),
      `screenshot-${screenshot}.${block.mediaType.split('/')[1]}`,
      { mimeType: block.mediaType },
    )
    const address = `storage://${stored.id}`
    content.push(
      { type: 'text', text: `Screenshot ${screenshot}: ${address}` },
      {
        type: 'file',
        mediaType: block.mediaType,
        data: { type: 'reference', reference: address },
        fileSize: stored.size,
        providerOptions: { openai: { imageDetail: 'original' } },
      },
    )
  }
  return { content }
}

export function apply(ctx: Context, config: ComputerConfig = {}) {
  const mode = config.mode ?? defaults.mode
  const cursorStyle = config.cursorStyle ?? defaults.cursorStyle
  const report = (error: unknown) => ctx.logger.warn('Desktop cleanup failed: %s', error)
  const turns = new DesktopTurns(
    (key, signal, onStop) => DesktopCell.open({
      mode,
      cursorStyle,
      requestTimeoutMs: config.requestTimeoutMs,
      enableWrites: true,
      acceptDefaultApproval: true,
      onStop,
      onDispatch: event => ctx.emit('lunacua/dispatch', event),
    }, key, signal),
    report,
  )

  ctx.on('agent/before-turn', ({ agent, turn, signal }) => turns.begin(agent, `${agent.id}:${turn}`, signal))
  ctx.on('agent/turn-failed', ({ agent, turn }) => turns.end(agent, `${agent.id}:${turn}`))
  ctx.on('chatluna/agent-turn', ({ agent }) => { turns.end(agent)?.catch(report) })
  ctx.on('chatluna/session-end', ({ agent }) => turns.end(agent))
  ctx.effect(() => () => turns.dispose(), 'livingfairy:computer')

  ctx.tools.define({
    name: 'computer_run',
    description: [
      'Run JavaScript for local computer interaction. Bindings persist across calls in this turn. Use nodeRepl.write(value) for text output.',
      ...guidance[mode],
      'Each screenshot has a numbered storage:// address immediately before its image. To share it, use that exact address in your normal ChatLuna reply: <message><img src="storage://returned-id"/></message>. Capture again for a current screenshot; reuse the address for an earlier one. Send selected screenshots when requested or useful to the reply. Routine observations stay in tool results. Creating an address stores the image; sending happens through the chat reply. If acting as a subagent, return the address to the parent agent for its reply.',
      ...(cursorStyle === 'highlight' ? [
        'Your stationary pointer appears as a small red arrow pointing up-left, with a solid black outline and blue glow. Only its upper-left tip marks the click position. Click the center of the visible target directly in screenshot pixels; the arrow body or glow can overlap an icon even when the tip is outside it.',
      ] : []),
    ].join('\n'),
    args: ToolSchema.args({ code: ToolSchema.string().required().description('JavaScript desktop cell') }),
    traits: { effect: 'exec', parallel: false, background: false, cancel: 'settle' },
    permission: () => ({ name: 'tool:computer_run', risk: 'dangerous' }),
    run: async ({ code }, call) => toToolResult(ctx, await turns.run(call, code)),
    render: {
      result: (_args, value) => ({ kind: 'generic', content: (value as unknown as Awaited<ReturnType<typeof toToolResult>>).content }),
    },
  })
}
