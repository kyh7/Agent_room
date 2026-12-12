import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { free, solids, dist } from '../src/layout.js'
mkdirSync('test-results', { recursive: true })
const server = await createServer({ mode: 'test', server: { host: '127.0.0.1', port: 5183 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1130, height: 795 } })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err)
    console.error(err)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text())
  })
  const shot = async (name) => page.screenshot({ path: 'test-results/' + name + '.png', timeout: 25000 })
  const ready = async () =>
    page.waitForFunction(() => window.app?.view.frame >= 2, null, { timeout: 35000 })
  const click = async (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click()
  const get = async () => page.evaluate(() => window.app.data)
  const deskBookVisible = () =>
    page.evaluate(() => {
      const book = app.data.items.find((i) => i.type === 'book')
      return app.view.objects.get(book.id).visible
    })
  const state = async () => page.evaluate(() => app.view.bule.state)
  const screen = (x, z, y = 0) => page.evaluate((p) => app.view.screen(p), { x, z, y })
  const tap = async (p) => page.mouse.click(p.x, p.y)
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(b.x, b.y, { steps: 3 })
    await page.mouse.up()
  }
  const button = async (key) => page.locator('[data-key="' + key + '"]').click()
  const advance = async (n) =>
    page.evaluate((n) => {
      const points = []
      for (let k = 0; k < n; k++) {
        app.view.bule.tick(0.04, k * 0.04, app.data.camera)
        points.push({ ...app.view.bule.pos })
      }
      return points
    }, n)
  await page.goto(server.resolvedUrls.local[0] + '?test')
  await ready()
  await shot('desktop')
  console.log(
    'WebGL ready',
    await page.evaluate(() => [app.view.frame, app.view.renderer.info.render.calls])
  )
  await click('settings')
  await click('auto')
  assert.equal((await get()).settings.auto, false)
  await page.keyboard.press('Escape')
  const data = await get()
  const point = await page.evaluate(() => app.view.screen(app.view.bule.p.position))
  await tap(point)
  assert.equal(await state(), 'happy')
  await click('play')
  await click('read')
  assert.equal(await state(), 'read')
  await advance(18)
  assert.ok(await deskBookVisible())
  assert.ok(await page.evaluate(() => app.view.bule.p.getObjectByName('heldBook').rotation.x < -1))
  await shot('reading')
  await page.evaluate(() => app.view.zoom(2.25))
  await shot('cover')
  await click('resetCamera')
  // Move straight away from the camera. A camera-relative heading would show the face.
  const alignment = await page.evaluate(() => {
    const {
      view: { bule },
      data: { camera }
    } = app
    const x = -Math.sin(camera.yaw),
      z = -Math.cos(camera.yaw)
    bule.go({ x: bule.pos.x + 2.5 * x, z: bule.pos.z + 2.5 * z })
    for (let n = 0; n < 16; n++) bule.tick(0.04, 0.04 * n, camera)
    return x * Math.sin(bule.p.rotation.y) + z * Math.cos(bule.p.rotation.y)
  })
  assert.ok(alignment > 0.98)
  await shot('turn-away')
  await advance(44)
  await page.evaluate(() => app.view.bule.go({ x: 0, z: 1.02 }))
  await advance(60)
  await click('play')
  await click('rest')
  assert.equal(await state(), 'rest')
  const target = { x: -1.26, z: 2.81 }
  await tap(await screen(target.x, target.z))
  const visited = await advance(55)
  assert.ok(visited.every((p) => free(p, solids(data.items))))
  assert.ok(dist(visited.at(-1), target) < 0.12, JSON.stringify(visited.at(-1)))
  console.log('BULE touch, rest, read, click-to-move passed')
  await drag({ x: 120, y: 257 }, { x: 249, y: 300 })
  assert.notEqual((await get()).camera.yaw, data.camera.yaw)
  await page.mouse.wheel(0, -130)
  await page.waitForFunction(() => app.data.camera.zoom > 1)
  await click('plus')
  await click('minus')
  await click('resetCamera')
  assert.deepEqual((await get()).camera, data.camera)
  console.log('Pointer camera, wheel zoom, controls passed')
  await click('music')
  assert.equal((await get()).settings.music, true)
  await click('music')
  await click('lights')
  assert.equal((await get()).settings.lights, false)
  await shot('night')
  await click('holiday')
  await click('snow')
  await click('festive')
  assert.equal((await get()).items.length, 23)
  // The sill now thaws gradually after precipitation stops.
  await page.waitForFunction(() => !app.view.room.snow.visible)
  assert.equal(await page.evaluate(() => app.view.room.snow.visible), false)
  await page.reload()
  await ready()
  assert.equal((await get()).items.length, 23)
  assert.equal((await get()).settings.lights, false)
  await click('holiday')
  await click('festive')
  await click('snow')
  assert.deepEqual((await get()).items, data.items)
  await click('holiday')
  await click('lights')
  await page.waitForFunction(() => {
    let lit = false
    app.view.objects.get('base25').traverse((o) => {
      if (o.material?.isMeshBasicMaterial) lit ||= o.material.color.r > 0.95
    })
    return lit
  })
  console.log('Lamp, Christmas presets, snow, reloading passed')
  await click('edit')
  await shot('edit')
  await button('stool')
  await tap(await screen(-1, 2.29))
  const item = (await get()).items.at(-1)
  assert.equal(item.type, 'stool')
  assert.ok(dist(item, { x: -1, z: 2.29 }) < 0.1)
  await drag(await screen(item.x, item.z, 0.55), await screen(0.69, 2.84, 0.55))
  let moved = (await get()).items.at(-1)
  assert.ok(moved.x > 0.48, JSON.stringify(moved))
  await click('rotate')
  assert.equal((await get()).items.at(-1).r, 1)
  await click('remove')
  assert.equal((await get()).items.length, data.items.length)
  await click('undo')
  assert.equal((await get()).items.length, data.items.length + 1)
  await click('redo')
  await click('undo')
  await button('植物')
  await button('flowers')
  await tap(await screen(-1.9, 2.5))
  assert.equal((await get()).items.at(-1).type, 'flowers')
  await button('灯饰')
  await button('candle')
  await tap(await screen(2.85, 1.29, 0.78))
  assert.equal((await get()).items.at(-1).type, 'flowers', 'blocked by books')
  await tap(await screen(2.44, 1.8, 0.78))
  const candle = (await get()).items.at(-1)
  assert.equal(candle.type, 'candle')
  assert.equal(candle.y, 0.78)
  await button('摆件')
  await button('art')
  await tap(await screen(4.21, -4.29, 2.26))
  assert.equal((await get()).items.at(-1).type, 'art')
  await button('圣诞')
  await shot('holiday')
  await button('gifts')
  await tap(await screen(2.31, 3.48))
  assert.equal((await get()).items.at(-1).type, 'gifts')
  await click('done')
  console.log('Furniture add, drag, rotate, delete, undo, redo, plants, tabletop and wall placement passed')
  const saved = await get()
  await page.reload()
  await ready()
  assert.deepEqual((await get()).items, saved.items)
  assert.deepEqual((await get()).settings, saved.settings)
  const download = page.waitForEvent('download')
  await click('photo')
  assert.match((await download).suggestedFilename(), /\.png$/)
  await click('settings')
  await click('confirmReset')
  await click('reset')
  assert.deepEqual((await get()).items, data.items)
  assert.equal((await get()).settings.auto, true)
  await advance(178)
  assert.notEqual(await state(), 'idle')
  console.log('Saved layout, photo, reset, autonomous behaviour passed')
  await page.reload()
  await ready()
  assert.equal((await get()).settings.auto, true)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('resetCamera')
  await shot('mobile')
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const touch = (type, coords) =>
    devtools.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: coords.map(([x, y], id) => ({ x, y, id }))
    })
  await touch('touchStart', [
    [155, 402],
    [235, 402]
  ])
  await touch('touchMove', [
    [128, 412],
    [274, 412]
  ])
  await touch('touchEnd', [])
  await page.waitForFunction(() => app.data.camera.zoom > 1.2)
  assert.ok((await get()).camera.y > 0)
  await click('resetCamera')
  await touch('touchStart', [[143, 399]])
  await touch('touchMove', [[254, 426]])
  await touch('touchEnd', [])
  await page.waitForFunction(() => app.data.camera.yaw < 0.5)
  await click('resetCamera')
  await click('edit')
  await shot('mobile-edit')
  await click('done')
  assert.equal(errors.length, 0)
  console.log('Mobile UI, touch rotation and pinch-to-zoom passed, no uncaught browser errors')
  await page.setViewportSize({ width: 1180, height: 830 })
  await click('settings')
  await click('auto')
  await page.keyboard.press('Escape')
  await click('weather')
  await button('840')
  await button('clear')
  await click('close')
  await shot('day')
  await click('weather')
  await button('rain')
  await page.getByLabel('锁定时刻').fill('02:15')
  await page.getByLabel('锁定时刻').dispatchEvent('change')
  await shot('weather')
  await page.keyboard.press('Escape')
  assert.equal((await get()).settings.fixedMinute, 135)
  await page.waitForFunction(() => !app.view.room.snow.visible)
  assert.ok(await page.evaluate(() => app.view.room.rain.visible && !app.view.room.snow.visible))
  const bed = (await get()).items.find((i) => i.type === 'bed')
  await tap(await screen(bed.x, bed.z + 0.67, 1))
  await advance(120)
  assert.equal(await state(), 'sleep')
  await shot('sleep')
  const quiltAmount = () =>
    page.evaluate(
      (id) => app.view.objects.get(id).getObjectByName('quilt').morphTargetInfluences[0],
      bed.id
    )
  assert.ok((await quiltAmount()) > 0.94)
  const beforeSleepCamera = (await get()).camera
  const bedShot = async (name, yaw, pitch) => {
    await page.evaluate(
      ({ bed, yaw, pitch }) => {
        const c = app.data.camera
        Object.assign(c, { yaw, pitch, zoom: 2.9, x: 0, y: 0 })
        app.view.updateCamera()
        const point = app.view.screen({ x: bed.x, y: 1.06, z: bed.z })
        c.x = (innerWidth * 0.5 - point.x) / innerWidth
        c.y = (innerHeight * 0.49 - point.y) / innerHeight
        app.view.updateCamera()
      },
      { bed, yaw, pitch }
    )
    await shot(name)
  }
  await page.locator('#snooze i').first().waitFor({ state: 'visible' })
  await bedShot('tucked-top', 0.08, 1.17)
  await bedShot('tucked-side', 1.32, 0.32)
  await bedShot('tucked', 0.66, 0.45)
  await page.evaluate((c) => {
    Object.assign(app.data.camera, c)
    app.view.updateCamera()
  }, beforeSleepCamera)
  const character = () => page.evaluate(() => app.view.bule.p.position)
  assert.ok(dist(await character(), bed) < 0.75)
  await tap(await screen(bed.x, bed.z + 0.67, 1.23))
  assert.equal(await state(), 'wake')
  await advance(16)
  assert.equal(await quiltAmount(), 0)
  await advance(90)
  await tap(await screen(bed.x, bed.z + 0.67, 1))
  await advance(120)
  assert.ok((await quiltAmount()) > 0.94)
  // The accelerated ticks change the pose. Wait for the renderer to update world matrices before picking.
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const face = await screen(bed.x, bed.z - 0.47, 1.92)
  assert.equal(await page.evaluate((p) => app.view.pick(p.x, p.y)?.type, face), 'bule')
  await tap(face)
  assert.equal(await state(), 'wake')
  await click('play')
  await click('drink')
  await advance(100)
  assert.equal(await state(), 'drink')
  await shot('drink')
  for (const [type, action] of [
    ['plant', 'water'],
    ['globe', 'spin'],
    ['sofa', 'rest'],
    ['window', 'watch']
  ]) {
    await page.evaluate(
      (type) => app.view.bule.interact(app.data.items.find((i) => i.type === type) || { type }),
      type
    )
    await advance(130)
    assert.equal(await state(), action)
  }
  await page.evaluate(() => app.view.bule.interact(app.data.items.find((i) => i.type === 'desk')))
  await advance(220)
  assert.equal(await state(), 'study')
  assert.equal(await deskBookVisible(), false)
  await shot('desk-reading')
  await click('play')
  await click('call')
  assert.equal(await deskBookVisible(), true)
  await advance(150)
  await click('focus')
  await shot('timer')
  await click('start')
  await advance(160)
  assert.equal(await state(), 'focus')
  assert.equal((await get()).timer.minutes, 25)
  assert.ok(
    dist(
      await character(),
      (await get()).items.find((i) => i.type === 'chair')
    ) < 0.2
  )
  await page.waitForFunction(() => app.data.camera.zoom > 1.85)
  await page.waitForTimeout(1100)
  assert.equal(await deskBookVisible(), false)
  await shot('study')
  await advance(650)
  assert.equal(await state(), 'focus')
  await click('pause')
  assert.equal(await deskBookVisible(), true)
  const paused = (await get()).timer.paused
  assert.ok(paused > 0)
  await page.reload()
  await ready()
  assert.equal((await get()).timer.paused, paused)
  assert.equal((await get()).settings.weather, 'rain')
  await click('pause')
  await advance(120)
  assert.equal(await state(), 'focus')
  assert.equal(await deskBookVisible(), false)
  await page.waitForFunction(() => app.data.camera.zoom > 1.85)
  await page.evaluate(() => (app.data.timer.end = Date.now() + 150))
  await page.waitForSelector('dialog.complete[open]')
  assert.equal(await state(), 'celebrate')
  assert.equal(await deskBookVisible(), true)
  await page.waitForTimeout(900)
  assert.ok(await page.evaluate(() => app.view.bule.p.parent.getObjectByName('confetti').visible))
  await shot('celebrate')
  await click('break')
  assert.equal((await get()).timer.kind, 'break')
  await click('stop')
  assert.equal((await get()).timer, null)
  assert.deepEqual((await get()).camera, data.camera)
  await click('journal')
  await shot('journal')
  assert.match(await page.locator('dialog').innerText(), /完成专注/)
  assert.match(await page.locator('dialog').innerText(), /在床上熟睡/)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('weather')
  await shot('weather-mobile')
  await page.keyboard.press('Escape')
  await click('focus')
  await click('start')
  await advance(160)
  await page.waitForFunction(() => app.data.camera.zoom > 1.85)
  await page.waitForTimeout(1100)
  await shot('study-mobile')
  await click('stop')
  assert.equal(await deskBookVisible(), true)
  assert.notEqual(await state(), 'celebrate')
  await click('weather')
  await button('storm')
  await click('ambience')
  await click('ambience')
  await button('1080')
  await button('420')
  await button('auto')
  await click('live')
  await page.keyboard.press('Escape')
  assert.equal((await get()).settings.fixedMinute, -1)
  await page.evaluate(() => {
    const old = app.data
    delete old.version
    old.items = old.items.filter((i) => i.type !== 'bed')
    old.items.find((i) => i.type === 'chair').r = 7
    old.settings = { snow: false, auto: false }
  })
  await page.reload()
  await ready()
  assert.equal((await get()).items.filter((i) => i.type === 'bed').length, 1)
  assert.equal((await get()).settings.weather, 'clear')
  await click('focus')
  await page.getByLabel('专注时长').fill('1')
  await click('start')
  await advance(200)
  assert.equal(await state(), 'focus')
  assert.equal((await get()).timer.minutes, 1)
  await page.waitForFunction(() => app.data.camera.zoom > 2.9)
  await page.evaluate(() => (app.data.timer.end = Date.now() + 150))
  await page.waitForSelector('dialog.complete[open]')
  await page.waitForTimeout(850)
  await shot('celebrate-mobile')
  await page.waitForFunction(() => app.view.bule.state !== 'celebrate')
  assert.equal(await page.evaluate(() => app.view.bule.p.parent.getObjectByName('confetti').visible), false)
  assert.deepEqual((await get()).camera, data.camera)
  await page.keyboard.press('Escape')
  assert.equal(errors.length, 0)
  console.log('Weather, sleep, wake, gestures, focus, pause, reload, break and journal passed')
} finally {
  await browser?.close()
  await server.close()
}
