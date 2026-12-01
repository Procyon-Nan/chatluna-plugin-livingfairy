import assert from 'node:assert/strict'
import test from 'node:test'
import { registerComputer } from '../lib/computer/index.js'
import { DesktopCell } from '@lunacua/core/runtime'

function fixture(t, open, config = {}, store = async buffer => ({ id: 'screenshot', size: buffer.length })) {
  const hooks = new Map(), tools = []
  let dispose
  t.mock.method(DesktopCell, 'open', open)
  registerComputer({
    logger: { warn: (...args) => assert.fail(args.join(' ')) },
    on: (name, hook) => hooks.set(name, hook),
    tools: { define: tool => tools.push(tool), filter() {} },
    routing: { get: () => ({ computerUse: true, mode: 'desktop', cursorStyle: 'highlight', ...config }) },
    chatluna_storage: { createTempFile: store },
    effect: setup => { dispose = setup() },
  })
  assert.deepEqual(tools.map(t => t.name), ['computer_run'])
  t.after(() => dispose())
  const tool = tools[0]
  const agent = { id: 'foo:bar' }
  const begin = (turn, who = agent, signal = new AbortController().signal) =>
    hooks.get('agent/before-turn')({ agent: who, turn, signal })
  const run = (turn, code, who = agent, signal = new AbortController().signal) =>
    tool.run(tool.args({ code }), { turn: who.id + ':' + turn, agent: who, signal })
  return { hooks, begin, run, tool, agent, dispose }
}

for (const mode of ['window', 'desktop']) {
  test(mode + ' exposes only its own instructions and forwards its mode to the cell', async t => {
    const configOverride = mode === 'desktop' ? {} : { mode, cursorStyle: 'hidden' }
    const f = fixture(t, async config => {
      assert.equal(config.mode, mode)
      assert.equal(config.cursorStyle, mode === 'desktop' ? 'highlight' : 'hidden')
      return { async run() { return {content:[]} }, async close() {} }
    }, configOverride)
    const [visible, hidden] = mode === 'window'
      ? [/computer\.apps\(\)/, /desktop\.get_screenshot/]
      : [/desktop\.get_screenshot/, /computer\.(?:apps|windows)/]
    await f.begin(1)
    Object.assign(configOverride, { mode: mode === 'desktop' ? 'window' : 'desktop' })
    const description = f.tool.describe(f.agent)
    assert.match(description, visible)
    assert.doesNotMatch(description, hidden)
    assert.equal(description.includes('small red arrow'), mode === 'desktop')
    await f.run(1, 'show(1)')
  })
}

test('real agent/turn identity owns one cell; render.result delivers a file block', async t => {
  const image = { type: 'image', mediaType: 'image/png', data: 'AA==' }
  let opened = 0, closed = 0
  const f = fixture(t, async (config, key) => {
    assert.equal(config.enableWrites, true)
    assert.equal(config.acceptDefaultApproval, true)
    assert.equal(key, 'foo:bar:1')
    opened++
    const state = []
    return {
      async run(code) {
        state.push(code)
        return { content: [{ type: 'text', text: state.join('/') }, image] }
      },
      async close() { closed++ },
    }
  })
  assert.deepEqual(f.tool.permission(), { name:'tool:computer_run', risk:'dangerous' })
  await assert.rejects(f.run(1, 'old'), /active ChatLuna/)
  await f.begin(1)
  await f.run(1, 'first')
  await assert.rejects(f.run(1, 'fake', { id: f.agent.id }), /active ChatLuna/)
  await assert.rejects(f.run(2, 'future'), /active ChatLuna/)
  const result = await f.run(1, 'next')
  const view = f.tool.render.result({}, JSON.parse(JSON.stringify(result)))
  assert.deepEqual(view.content, result.content)
  assert.deepEqual(result.content, [{ type: 'text', text: 'first/next' }, {
    type: 'text', text: 'Screenshot 1: storage://screenshot',
  }, {
    type: 'file', mediaType: 'image/png', data: { type: 'reference', reference: 'storage://screenshot' },
    fileSize: 1,
    providerOptions: { openai: { imageDetail: 'original' } },
  }])
  f.hooks.get('chatluna/agent-turn')({ agent: f.agent })
  await f.begin(2)
  assert.equal(opened, 1)
  assert.equal(closed, 1)
  await assert.rejects(f.run(1, 'late'), /active ChatLuna/)
})

test('screenshots keep their bytes, order and precision with one address per image', async t => {
  const images = [
    { type: 'image', mediaType: 'image/png', data: 'AAECAw==' },
    { type: 'image', mediaType: 'image/jpeg', data: 'BAUGBw==' },
  ]
  const stored = []
  const f = fixture(t, async () => ({
    async run() { return { content: [images[0], { type: 'text', text: 'click: sent' }, images[1]] } },
    async close() {},
  }), {}, async (buffer, filename, options) => {
    stored.push({ buffer, filename, options })
    return { id: `image-${stored.length}`, size: buffer.length }
  })
  await f.begin(1)
  const result = await f.run(1, 'screenshots')
  assert.equal(result.content[2].text, 'click: sent')
  for (let i = 0; i < images.length; i++) {
    assert.deepEqual(stored[i].buffer, Buffer.from(images[i].data, 'base64'))
    assert.equal(stored[i].options.mimeType, images[i].mediaType)
    const [label, file] = result.content.slice(i * 3, i * 3 + 2)
    assert.equal(label.text, `Screenshot ${i + 1}: storage://image-${i + 1}`)
    assert.deepEqual(file.data, { type: 'reference', reference: `storage://image-${i + 1}` })
    assert.equal(file.mediaType, images[i].mediaType)
    assert.equal(file.fileSize, stored[i].buffer.length)
    assert.equal(file.providerOptions.openai.imageDetail, 'original')
  }
  assert.deepEqual(stored.map(file => file.filename), ['screenshot-1.png', 'screenshot-2.jpeg'])
})

test('same turn serializes; competitors receive desktop_busy through the end of cleanup', async t => {
  const first = Promise.withResolvers(), started = Promise.withResolvers(), closing = Promise.withResolvers(), log = []
  const f = fixture(t, async () => ({
    async run(code) {
      log.push(code)
      if (code === 'first') { started.resolve(); await first.promise }
      return { content: [] }
    },
    close: () => closing.promise,
  }))
  const other = { id: 'other' }
  await f.begin(1)
  await f.begin(1, other)
  const a = f.run(1, 'first'), b = f.run(1, 'second')
  await started.promise
  await assert.rejects(f.run(1, 'competing', other), /desktop_busy/)
  assert.deepEqual(log, ['first'])
  first.resolve()
  await Promise.all([a, b])
  const failed = f.hooks.get('agent/turn-failed')({ agent: f.agent, turn: 1 })
  await assert.rejects(f.run(1, 'during close', other), /desktop_busy/)
  closing.resolve()
  await failed
  await f.run(1, 'after close', other)
  assert.deepEqual(log, ['first', 'second', 'after close'])
})

test('closing access while an approved cell is queued prevents its desktop input', async t => {
  const settings = { computerUse: true }
  const started = Promise.withResolvers(), release = Promise.withResolvers(), calls = []
  const f = fixture(t, async () => ({
    async run(code) {
      calls.push(code)
      started.resolve()
      await release.promise
      return { content: [] }
    },
    async close() {},
  }), settings)
  await f.begin(1)
  const first = f.run(1, 'first')
  await started.promise
  const queued = f.run(1, 'queued')
  settings.computerUse = false
  release.resolve()
  await first
  await assert.rejects(queued, /disabled for this conversation/)
  assert.deepEqual(calls, ['first'])
})

test('cleanup failure is reported without blocking the next desktop owner', async t => {
  const f = fixture(t, async (_, key) => ({
    async run() { return { content: [{ type: 'text', text: key }] } },
    async close() { if (key.endsWith(':1')) throw Error('screenshot cleanup failed') },
  }))
  await f.begin(1)
  await f.run(1, 'first')
  await assert.rejects(f.hooks.get('agent/turn-failed')({ agent:f.agent, turn:1 }), /cleanup failed/)
  await f.begin(2)
  assert.deepEqual((await f.run(2, 'next')).content, [{ type: 'text', text: 'foo:bar:2' }])
})

for (const cause of ['tool timeout', 'agent stopped', 'unload']) {
  test(cause + ' fences the cell even when open settles late', async t => {
    const started = Promise.withResolvers(), opened = Promise.withResolvers()
    let closed = 0, ran = 0
    const f = fixture(t, async (_, key, signal) => {
      started.resolve()
      await opened.promise
      assert.ok(signal.aborted)
      return { async run() { ran++ }, async close() { closed++ } }
    })
    const stop = new AbortController(), timeout = new AbortController()
    await f.begin(3, f.agent, stop.signal)
    const request = f.run(3, 'late', f.agent, timeout.signal)
    await started.promise
    if (cause === 'tool timeout') timeout.abort()
    if (cause === 'agent stopped') stop.abort()
    if (cause === 'unload') f.dispose()
    opened.resolve()
    await assert.rejects(request, /desktop turn ended/)
    assert.equal(closed, 1)
    assert.equal(ran, 0)
    await assert.rejects(f.run(3, 'retry'), /active ChatLuna/)
  })
}

test('stop interrupts running code and rejects queued code before later turns can act', async t => {
  const started = Promise.withResolvers(), calls = []
  let closed = 0
  const f = fixture(t, async () => ({
    async run(code, signal) {
      calls.push(code)
      if (code !== 'blocked') return { content: [] }
      started.resolve()
      return new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      })
    },
    async close() { closed++ },
  }))
  await f.begin(1)
  const timeout = new AbortController()
  const a = f.run(1, 'blocked', f.agent, timeout.signal)
  const b = f.run(1, 'queued')
  await started.promise
  timeout.abort()
  await Promise.all([assert.rejects(a, /desktop turn ended/), assert.rejects(b, /desktop turn ended/)])
  assert.equal(closed, 1)
  await f.begin(2)
  await f.run(2, 'new')
  await f.hooks.get('agent/turn-failed')({ agent: f.agent, turn: 1 })
  await f.run(2, 'still open')
  assert.deepEqual(calls, ['blocked', 'new', 'still open'])
})

test('fatal cell termination releases the desktop but preserves its last receipt', async t => {
  let closed = 0
  const receipt = { content: [{ type: 'text', text: 'click: sent' }] }
  const f = fixture(t, async () => ({
    isClosed: false,
    async run() { this.isClosed = true; return receipt },
    async close() { closed++ },
  }))
  await f.begin(1)
  assert.deepEqual(await f.run(1, 'partial'), receipt)
  assert.equal(closed, 1)
  await assert.rejects(f.run(1, 'replay'), /active ChatLuna/)
  const other = { id: 'other' }
  await f.begin(1, other)
  assert.deepEqual(await f.run(1, 'new', other), receipt)
})

test('settling a call does not unsubscribe the turn from a shared abort signal', async t => {
  const stop = new AbortController()
  let closed = false
  const f = fixture(t, async () => ({ async run() { return { content: [] } }, async close() { closed = true } }))
  await f.begin(1, f.agent, stop.signal)
  await f.run(1, 'done', f.agent, stop.signal)
  stop.abort()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(closed, true)
})

for (const phase of ['expired', 'interrupted']) {
  test(phase + ' closes the runtime and rejects further input in that turn', async t => {
    let stop, closed = 0
    const f = fixture(t, async config => {
      stop = config.onStop
      return { run: async () => ({ content: [] }), close: async () => { closed++ } }
    })
    await f.begin(1)
    await f.run(1, 'show(1)')
    stop(phase)
    await assert.rejects(f.run(1, 'late'), phase === 'expired' ? /active ChatLuna/ : /do not retry/)
    const other = { id: 'other' }
    await f.begin(1, other)
    await f.run(1, 'show(2)', other)
    assert.equal(closed, 1)
  })
}
