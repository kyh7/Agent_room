import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { resolve } from 'node:path'
import { mkdtempSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dial } from '../service/web.js'
import { companion } from '../vite.config.js'
const base = resolve('test-results/.bule')
mkdirSync(base, { recursive: true })
const dir = mkdtempSync(base + '/vite-')
const port = 52188
const vite = await createServer({
  configFile: false,
  plugins: [companion(dir)],
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    fs: { deny: ['**/.bule/**'] },
    watch: { ignored: ['**/test-results/**'] }
  }
})
await vite.listen()
let browser, client
const errors = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const context = await browser.newContext()
  const open = async () => {
    const p = await context.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    await p.goto(vite.resolvedUrls.local[0] + '?test', { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => window.app?.sync.live, {}, { timeout: 15000 })
    return p
  }
  const a = await open()
  const owner = () => Number(readFileSync(dir + '/owner', 'utf8'))
  const pid = owner()
  const b = await open()
  client = await dial(dir)
  const input = createInterface({ input: client })[Symbol.asyncIterator]()
  const send = (c) => client.write(JSON.stringify(c) + '\n')
  for (let i = 0; i < 2; i++) {
    send({ op: 'home', root: resolve('dist'), port })
    const result = JSON.parse((await input.next()).value)
    assert.equal(result.url, vite.resolvedUrls.local[0])
    assert.deepEqual(result.browsers, ['com.google.Chrome', 'com.google.Chrome'])
    assert.equal(owner(), pid)
  }
  assert.equal(context.pages().length, 2)
  send({ op: 'start', kind: 'focus', minutes: 25 })
  for (const p of [a, b]) await p.waitForFunction(() => app.data.timer?.kind === 'focus')
  assert.equal(await a.evaluate(() => app.data.timer.end), await b.evaluate(() => app.data.timer.end))
  await Promise.all([a, b].map((p) => p.locator('[data-action=pause]').click()))
  await a.waitForFunction(() => app.data.timer.paused > 0)
  await b.waitForFunction(() => app.data.timer.paused > 0)
  assert.equal(await b.evaluate(() => app.data.journal.filter((x) => x.text === '暂停专注').length), 1)
  await a.locator('[data-action=stop]').click()
  await b.waitForFunction(() => !app.data.timer)
  await b.close()
  client.destroy()
  console.log('Vite, two pages, duplicate pauses, single owner and browser registration passed')
  process.kill(pid, 'SIGTERM')
  // Simulate the old service PID being reused by a live, unrelated process.
  writeFileSync(dir + '/owner', String(process.pid))
  await a.waitForFunction(() => !app.sync.live, null, { timeout: 4000 })
  await a.locator('[data-action=weather]').click()
  await a.locator('[data-key=clear]').click()
  await a.keyboard.press('Escape')
  await a.waitForFunction(() => app.sync.live, null, { timeout: 15000 })
  assert.notEqual(owner(), pid)
  assert.notEqual(owner(), process.pid)
  assert.equal(await a.evaluate(() => app.data.settings.weather), 'clear')
  const latest = JSON.parse(readFileSync(dir + '/life.json'))
  assert.equal(latest.room.settings.weather, 'clear')
  assert.equal(latest.room.timer, null)
  assert.equal(latest.room.journal.filter((x) => x.text.startsWith('开始专注')).length, 1)
  assert.deepEqual(errors, [])
  console.log('Fallback, reconnect, settings merge and timer tombstone passed')
} finally {
  client?.destroy()
  await browser?.close()
  await vite.close()
}
