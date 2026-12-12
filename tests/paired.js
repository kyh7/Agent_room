import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { chromium } from 'playwright'
const app = spawn('BULE.app/Contents/MacOS/BULE', ['--verify', '--paired'], {
  stdio: ['ignore', 'pipe', 'inherit']
})
const done = once(app, 'exit')
const lines = createInterface({ input: app.stdout })
const errors = []
let browser
try {
  const [line] = await Promise.race([once(lines, 'line'), done])
  assert.equal(line, 'READY http://127.0.0.1:52186/')
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(line.slice(6), { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('#mood')?.textContent.includes('睡'))
  const click = (id) =>
    page
      .locator('[data-action=' + id + ']:visible')
      .first()
      .click({ timeout: 5000 })
  await click('play')
  await click('wake')
  await page.waitForFunction(() => document.querySelector('#countdown')?.textContent.includes(':'))
  await click('pause')
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem('bule.room.v1')).journal.some((x) => x.text === '继续专注')
  )
  await click('stop')
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('bule.room.v1')).timer)
  assert.equal(page.context().pages().length, 1)
  await browser.close()
  browser = null
  console.log('Browser exited, waiting for spontaneous activity from BULE.app')
  const [code] = await done
  assert.equal(code, 0)
  assert.deepEqual(errors, [])
  console.log('Packaged app and Chrome passed')
} finally {
  if (!app.signalCode && app.exitCode === null) app.kill()
  await browser?.close()
}
