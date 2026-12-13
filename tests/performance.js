import { createServer } from 'vite'
import { chromium } from 'playwright'
import { defaults, storageKey } from '../src/layout.js'
import assert from 'node:assert/strict'

const server = await createServer({ mode: 'test', server: { host: '127.0.0.1', port: 52201 } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--mute-audio']
  })
  const page = await browser.newPage({ viewport: { width: 1130, height: 795 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const data = defaults()
  Object.assign(data.settings, { weather: 'clear', fixedMinute: 720, auto: false, eco: false })
  await page.addInitScript(
    ([key, room]) => {
      localStorage.setItem(key, JSON.stringify(room))
      const real = Date.now.bind(Date)
      window.offset = 0
      Date.now = () => real() + window.offset
    },
    [storageKey, data]
  )
  await page.goto(server.resolvedUrls.local[0] + '?test')
  await page.waitForFunction(() => window.app?.view.frame > 5 && localStorage.getItem('bule.memory.v1'))
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = app.view.renderer.getContext()
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    })
  )
  const measure = async (label, ms = 5000) => {
    const sample = await page.evaluate(async (ms) => {
      const v = app.view
      const a = performance.now(),
        first = v.frame
      const state = v.bule.state
      await new Promise((resolve) => setTimeout(resolve, ms))
      const seconds = (performance.now() - a) / 1000
      return {
        state,
        endState: v.bule.state,
        seconds,
        frames: v.frame - first,
        fps: (v.frame - first) / seconds,
        eco: app.data.settings.eco,
        fade: document.querySelector('#fade').style.opacity,
        hidden: document.hidden,
        audio: app.sound.meter?.context.state ?? 'uninitialized'
      }
    }, ms)
    console.log(label, JSON.stringify(sample))
    return sample
  }
  await page.waitForTimeout(1700)
  await page.evaluate(() => app.view.bule.reconcile())
  await measure('normal')
  await page.waitForTimeout(61000)
  await measure('idle')
  await page.mouse.move(402, 310)
  await page.mouse.down()
  const drag = measure('drag', 3000)
  for (let i = 0; i < 85; i++) {
    await page.mouse.move(402 + 65 * Math.sin(i / 20), 310)
    await page.waitForTimeout(33)
  }
  await drag
  await page.mouse.up()
  await page.evaluate(() => app.view.edit(true))
  await measure('edit', 3500)
  await page.evaluate(() => {
    app.view.edit(false)
    app.view.bule.act('celebrate')
  })
  await measure('celebration', 2600)
  await page.evaluate(() => app.view.bule.act('read'))
  await page.waitForTimeout(1500)
  await measure('read')
  await page.evaluate(() => {
    app.display.set('fullscreen', false)
    app.display.set('fade', 15)
    app.display.enter('night')
  })
  await page.waitForFunction(() => app.view.bule.state === 'sleep')
  await page.waitForTimeout(2200)
  await measure('sleep')
  await page.evaluate(() => (window.offset += 17 * 60000))
  await page.waitForFunction(() => document.querySelector('#fade').style.opacity === '1')
  await page.waitForTimeout(500)
  const black = await measure('black')
  await page.mouse.move(401, 311)
  await page.waitForFunction(() => document.querySelector('#fade').style.opacity === '0')
  await measure('resume', 850)
  await page.evaluate(() => {
    app.display.exit()
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const hidden = await measure('hidden')
  await page.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    app.data.settings.eco = true
    app.view.quality()
    app.view.edit(true)
  })
  await measure('eco-edit', 3500)
  await page.evaluate(() => {
    const v = app.view
    v.edit(false)
    app.data.settings.eco = false
    v.quality()
    v.bule.follow({ action: 'walk', auto: true, dest: { x: v.bule.pos.x > 0 ? -5 : 5, z: 3.6 } })
  })
  const walk = await measure('walk', 2000)
  assert.equal(walk.endState, 'walk')
  await page.evaluate(() => app.display.enter('study'))
  await page.waitForFunction(() => app.view.bule.state === 'study')
  await measure('study')
  assert.deepEqual(errors, [])
  if (!process.argv.includes('--baseline')) {
    assert.equal(black.frames, 0)
    assert.equal(hidden.frames, 0)
    assert.notEqual(hidden.audio, 'running')
  }
} finally {
  await browser?.close()
  await server.close()
}
