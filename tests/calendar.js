import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('test-results', { recursive: true })
const server = await createServer({ mode: 'test', server: { host: '127.0.0.1', port: 5186 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader']
  })
  const errors = []
  const open = async (day) => {
    const p = await browser.newPage({ viewport: { width: 1130, height: 795 } })
    p.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    await p.clock.setFixedTime(new Date(day + 'T04:05:00Z'))
    await p.goto(server.resolvedUrls.local[0] + '?test')
    await p.waitForFunction(() => window.app?.view.frame > 1 && localStorage.getItem('bule.memory.v1'))
    return p
  }
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click({ timeout: 5000 })
  const shot = (name) => page.screenshot({ path: 'test-results/' + name + '.png' })
  const state = () => page.evaluate(() => app.view.bule.state)
  let page = await open('2026-12-12')
  assert.equal(await state(), 'welcome')
  await shot('first-visit')
  await click('calendar')
  assert.match(await page.locator('dialog').innerText(), /已保存到本机文件/)
  await page.reload()
  await page.waitForFunction(() => window.app?.view.frame > 4)
  assert.equal(await state(), 'idle')
  await click('focus')
  await click('start')
  await page.clock.setFixedTime(new Date('2026-12-12T04:30:01Z'))
  await page.waitForSelector('dialog.complete[open]', { timeout: 5000 })
  await page.keyboard.press('Escape')
  await click('calendar')
  assert.match(await page.locator('.totals').innerText(), /25 分钟/)
  await page.close()
  // A new browser context has no room data, so earlier visits can only come from disk.
  page = await open('2026-12-14')
  await click('calendar')
  assert.equal(await page.locator('.visited').count(), 2)
  assert.equal(await page.locator('.missed').count(), 1)
  assert.match(await page.locator('.totals').innerText(), /25 分钟/)
  await page.locator('.days [data-key="2026-12-25"]').click()
  await click('perform')
  assert.equal(await state(), 'present')
  await page.close()
  page = await open('2026-12-25')
  assert.equal(await state(), 'present')
  await page.waitForTimeout(900)
  await shot('christmas-visit')
  await click('calendar')
  assert.equal(await page.locator('.visited').count(), 3)
  await shot('calendar')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('calendar-mobile')
  await page.getByLabel('下个月').click()
  assert.match(await page.locator('.month').innerText(), /2027 年 1 月/)
  await page.getByLabel('下个月').click()
  await page.locator('.days [data-key="2027-02-06"]').click()
  assert.match(await page.locator('.dayInfo').innerText(), /春节/)
  await click('perform')
  assert.equal(await state(), 'lantern')
  await page.waitForTimeout(800)
  await shot('lantern')
  await page.clock.setFixedTime(new Date('2026-12-31T16:00:01Z'))
  await page.keyboard.press('Shift')
  await page.waitForFunction(() => app.view.bule.state === 'stars', null, { timeout: 4000 })
  await click('calendar')
  assert.match(await page.locator('.totals').innerText(), /4 天/)
  assert.deepEqual(errors, [])
  console.log(
    'First arrival, refresh, calendar, focus, disk persistence, day rollover and festive actions passed'
  )
} finally {
  await browser?.close()
  await server.close()
}
