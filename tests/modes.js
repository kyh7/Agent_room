import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { defaults, valid } from '../src/layout.js'

const dir = 'test-results/scenes'
mkdirSync(dir, { recursive: true })
const server = await createServer({ mode: 'test', server: { host: '127.0.0.1', port: 5197 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader']
  })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const clock = async (minute) => p.clock.setFixedTime(new Date(Date.UTC(2026, 11, 13, 12, minute)))
  await clock(0)
  const d = defaults()
  d.settings.fixedMinute = 1410
  d.settings.weather = 'rain'
  d.settings.auto = false
  d.camera.yaw = 0.93
  d.camera.zoom = 1.12
  const bed = d.items.find((i) => i.type === 'bed')
  Object.assign(bed, { x: -0.8, z: 3.45, r: 2 })
  assert.ok(valid(bed, d.items))
  await p.addInitScript((state) => {
    if (localStorage.getItem('bule.room.v1')) return
    localStorage.setItem('bule.room.v1', JSON.stringify(state))
    localStorage.setItem(
      'bule.immersive.v1',
      JSON.stringify({ idle: 1, fullscreen: true, focus: true, days: true, fade: 15, awake: true })
    )
    Object.defineProperty(navigator, 'wakeLock', { value: undefined })
  }, d)
  const shot = async (name) => {
    await p.screenshot({ path: dir + '/' + name + '.png' })
    console.log(name)
  }
  await p.goto(server.resolvedUrls.local[0] + '?test')
  await p.waitForFunction(() => window.app?.view.frame >= 6 && localStorage.getItem('bule.memory.v1'))
  await clock(2)
  await p.waitForFunction(() => app.display.mode === 'room')
  assert.equal(await p.evaluate(() => !!document.fullscreenElement), false)
  await p.keyboard.press('Escape')
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('f')
    await p.waitForFunction(() => app.display.mode === 'room')
    await p.waitForTimeout(255)
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !app.display.mode && !document.fullscreenElement)
    assert.deepEqual(await p.evaluate(() => app.data.camera), d.camera)
  }
  await p.evaluate(() => {
    app.display.set('fullscreen', false)
    app.display.set('idle', 0)
  })
  await p.keyboard.press('f')
  const mode = async (name) => p.locator('#floating select').selectOption(name)
  await mode('night')
  await p.waitForFunction(() => app.view.bule.state === 'sleep')
  await p.waitForTimeout(3000)
  await shot('moving-bed')
  await p.waitForTimeout(5100)
  await shot('custom-bed')
  assert.equal(await p.evaluate(() => app.view.bule.target.id), bed.id)
  await clock(19)
  await p.waitForFunction(() => document.querySelector('#fade').style.opacity === '1')
  const blanket = await p.evaluate(() => app.view.screen({ x: -0.25, z: 3.45, y: 1.12 }))
  await p.mouse.move(blanket.x, blanket.y)
  await p.waitForFunction(() => document.querySelector('#fade').style.opacity === '0')
  await p.mouse.click(blanket.x, blanket.y)
  await p.waitForFunction(() => app.view.bule.state === 'wake')
  await mode('cinema')
  await p.locator('#filmTools select').selectOption('tree')
  await p.locator('[data-control=lock]').click()
  const pose = await p.evaluate(() => app.view.director.pose)
  await p.waitForTimeout(340)
  assert.deepEqual(await p.evaluate(() => app.view.director.pose), pose)
  await mode('study')
  await p.waitForFunction(() => app.view.bule.state === 'study')
  await p.locator('[data-control=start]').click()
  await p.waitForFunction(() => app.view.bule.state === 'focus')
  const end = await p.evaluate(() => app.data.timer.end)
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => app.data.timer.end), end)
  assert.deepEqual(await p.evaluate(() => app.data.camera), d.camera)
  await p.keyboard.press('f')
  await mode('study')
  await p.waitForTimeout(4100)
  await clock(20)
  await p.waitForTimeout(720)
  await shot('focus')
  await p.mouse.move(596, 356)
  await p.locator('[data-control=pause]').click()
  await clock(21)
  assert.equal(await p.evaluate(() => app.data.timer.paused), 24 * 60000)
  await p.locator('[data-control=pause]').click()
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(600)
  await shot('study-mobile')
  assert.ok(
    await p.evaluate(() => {
      const clock = app.data.items.find((i) => i.type === 'clock')
      return (
        app.view.screen({ ...clock, y: clock.y + 0.54 }).y >
        document.querySelector('#minimal').getBoundingClientRect().bottom
      )
    })
  )
  await p.setViewportSize({ width: 1360, height: 850 })
  await clock(46)
  await p.waitForFunction(() => app.view.bule.state === 'celebrate')
  await p.waitForTimeout(780)
  await shot('celebrate')
  assert.equal(await p.locator('dialog').isVisible(), false)
  assert.match(await p.locator('#dial').innerText(), /25 分钟/)
  await p.mouse.move(456, 528)
  await p.locator('[data-control=break]').click({ timeout: 5000 })
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => app.data.timer.kind), 'break')
  assert.deepEqual(await p.evaluate(() => app.data.items), d.items)
  assert.equal(await p.evaluate(() => app.data.settings.fixedMinute), 1410)
  assert.deepEqual(errors, [])
  console.log(
    'Idle entry, repeated fullscreen, custom layout, fade/wake, camera lock, focus, stats & rest passed'
  )
} finally {
  await browser?.close()
  await server.close()
}
