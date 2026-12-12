import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('test-results', { recursive: true })
const server = await preview({ mode: 'test', preview: { host: '127.0.0.1', port: 4193 } })
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#mood:not(:empty)')
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
  await page.screenshot({ path: 'test-results/main.png' })
  await page.mouse.move(678, 534)
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -153)
  await page.waitForTimeout(430)
  await page.screenshot({ path: 'test-results/detail.png' })
  await page.getByRole('button', { name: '还原视角' }).click()
  await page.getByRole('button', { name: '装修', exact: true }).click()
  assert.equal(await page.locator('.tile').count(), 9)
  await page.getByRole('button', { name: '完成' }).click()
  assert.deepEqual(errors, [])
  console.log('Production build loaded and rendered. Zoom, reset and catalog passed.')
} finally {
  await browser?.close()
  await server.close()
}
