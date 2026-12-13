import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const dir = 'test-results/scenes'
mkdirSync(dir, { recursive: true })
const server = await createServer({ mode: 'test', server: { host: '127.0.0.1', port: 5198 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 1600))
    }
  })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  const snap = async (name) => {
    await page.screenshot({ path: dir + '/' + name + '.png' })
    console.log(name)
  }
  const ready = () => page.waitForFunction(() => window.app?.view.frame > 3, null, { timeout: 15000 })
  await page.goto(server.resolvedUrls.local[0] + '?test')
  await ready()
  const scene = async (minute, weather = 'clear', act = 'idle', camera = {}) => {
    await page.evaluate(
      ({ minute, weather, camera }) => {
        const d = app.data
        Object.assign(d.settings, { fixedMinute: minute, weather, auto: false })
        d.position = { x: 0, z: 1.02 }
        Object.assign(d.camera, { yaw: 0.66, pitch: 0.45, zoom: 1, x: 0, y: 0 }, camera)
        localStorage.setItem('bule.room.v1', JSON.stringify(d))
      },
      { minute, weather, camera }
    )
    await page.reload()
    await ready()
    await page.evaluate((act) => {
      const { bule } = app.view
      bule.act(act)
      for (let j = 0; j < 125; j++) bule.tick(0.04, 0.04 * j, app.data.camera)
      document.querySelector('#bubble').hidden = true
    }, act)
    await page.waitForTimeout(520)
  }
  const stage = process.argv[2] || 'all'
  if (['light', 'all'].includes(stage)) {
    await scene(420)
    await snap('morning')
    await scene(760)
    await snap('noon')
    await scene(1070)
    await snap('dusk')
    await scene(1390, 'clear', 'read')
    await snap('night')
    await scene(128, 'snow', 'sleep', { yaw: 0.25, pitch: 0.54 })
    await page.waitForTimeout(3200)
    await snap('bed')
  }
  if (['weather', 'all'].includes(stage)) {
    for (const [weather, m] of [
      ['rain', 1392],
      ['snow', 1225],
      ['fog', 492],
      ['storm', 1152],
      ['clear', 1200]
    ]) {
      await scene(m, weather, 'idle', { zoom: 2.32, pitch: 0.2, yaw: 0.13, y: 0.4, x: -0.1 })
      if (weather === 'clear') await page.waitForTimeout(4900)
      await snap(weather === 'clear' ? 'show' : weather)
      if (weather === 'storm') {
        await page.waitForFunction(() => app.view.room.weights.flash > 0.06, null, { timeout: 30000 })
        await snap('lightning')
      }
    }
  }
  if (['ui', 'all'].includes(stage)) {
    await scene(1205, 'snow')
    const original = await page.evaluate(() => app.data.camera)
    await page.keyboard.press('f')
    await page.waitForTimeout(1050)
    await snap('immersive')
    await page.waitForTimeout(4500)
    await snap('panorama')
    assert.ok(await page.locator('#floating').isHidden())
    await page.mouse.move(220, 320)
    await page.locator('[data-control=clock]').click()
    await page.keyboard.press('Escape')
    assert.deepEqual(await page.evaluate(() => app.data.camera), original)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(600)
    await snap('mobile')
    await page.locator('#top [data-action=settings]').click()
    await page.locator('[data-action=immersion]').click()
    await snap('prefs')
  }
  if (['film', 'all'].includes(stage)) {
    await page.setViewportSize({ width: 1360, height: 850 })
    await scene(1399, 'rain')
    await page.evaluate(() => {
      app.display.set('clock', true)
      app.display.set('fullscreen', false)
      app.display.enter('cinema')
    })
    const jump = async (action, shot, seconds = 10) => {
      await page.evaluate(
        ({ action, shot, seconds }) => {
          const { bule, director } = app.view
          if (action) {
            bule.act(action)
            for (let i = 0; i < 120; i++) bule.tick(0.04, 0.04 * i, app.data.camera)
          }
          if (shot) director.select(shot)
          director.tick(seconds)
        },
        { action, shot, seconds }
      )
      await page.waitForTimeout(550)
    }
    await page.waitForTimeout(5650)
    for (const [name, act] of [
      ['sofa', 'idle'],
      ['desk', 'idle'],
      ['tree', 'idle'],
      ['watch', 'watch'],
      ['glass', 'idle'],
      ['cup', 'drink'],
      ['read', 'read']
    ]) {
      if (name === 'tree') {
        await page.evaluate(() => {
          app.data.settings.weather = 'snow'
          app.view.environment()
        })
        await page.waitForTimeout(2900)
      }
      if (name === 'watch') {
        await page.evaluate(() => {
          app.data.settings.weather = 'rain'
          app.view.environment()
        })
        await page.waitForTimeout(2600)
      }
      await jump(act, name)
      await snap('film-' + name)
    }
    await page.evaluate(() => app.display.enter('study'))
    await jump('study')
    await snap('study')
    await page.evaluate(() => app.display.enter('night'))
    await jump('sleep')
    await page.waitForTimeout(5300)
    await snap('goodnight')
    const center = await page.evaluate(() => app.view.screen(app.view.bule.p.position))
    await page.mouse.click(center.x, center.y)
    await page.waitForFunction(() => app.view.bule.state === 'wake', null, { timeout: 3500 })
    await page.keyboard.press('Escape')
  }
  if (['sound', 'all'].includes(stage)) {
    await page.setViewportSize({ width: 1140, height: 810 })
    await page.locator('#top [data-action=settings]').click()
    await page.locator('[data-action=sound]').click()
    const pick = page.locator('[data-mix=preset]')
    const peak = () =>
      page.evaluate(() => {
        const analyser = app.sound.meter
        const waveform = new Float32Array(analyser.fftSize)
        analyser.getFloatTimeDomainData(waveform)
        return Math.max(...waveform.map((x) => Math.abs(x)))
      })
    for (const id of ['study', 'pier', 'winter', 'dawn', 'quiet']) {
      await pick.selectOption(id)
      await page.waitForTimeout(1200)
      if (id !== 'quiet') assert.ok((await peak()) > 0.00001)
    }
    await pick.selectOption('study')
    await page.waitForTimeout(1200)
    await snap('sound')
    await page.locator('[data-mix=muted]').check()
    await page.waitForTimeout(1900)
    assert.ok((await peak()) < 0.0001)
    const audioState = () => page.evaluate(() => app.sound.meter.context.state)
    assert.equal(await audioState(), 'suspended')
    await page.locator('[data-mix=muted]').uncheck()
    await page.waitForFunction(() => app.sound.meter.context.state === 'running')
    await page.locator('[data-mix=muted]').check()
    await page.reload()
    await ready()
    assert.equal(await page.evaluate(() => app.sound.mix.muted), true)
    assert.equal(await page.evaluate(() => app.sound.mix.preset), 'study')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
