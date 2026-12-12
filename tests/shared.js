import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { dial } from '../service/web.js'
import { defaults } from '../src/layout.js'
import { setTimeout as wait } from 'node:timers/promises'
import { spawn } from 'node:child_process'
const base = resolve('test-results/.bule')
mkdirSync(base, { recursive: true })
const dir = mkdtempSync(base + '/share-')
const old = { visits: {}, sessions: { 1700000000000: 12 } }
writeFileSync(dir + '/memories.json', JSON.stringify(old))
const port = 52189,
  url = 'http://127.0.0.1:' + port + '/'
const errors = []
let browser, socket, child, latest, home
async function until(predicate) {
  for (let i = 0; i < 150; i++) {
    if (predicate()) return
    await wait(100)
  }
  throw Error('timeout ' + predicate + ' ' + JSON.stringify(latest?.event))
}
async function boot() {
  child = spawn(process.execPath, ['service/server.js', dir], { stdio: 'inherit' })
  await wait(300)
  socket = await dial(dir)
  createInterface({ input: socket }).on('line', (l) => {
    const reply = JSON.parse(l)
    if (reply.event) latest = reply
    else if (reply.url) home = reply.url
    else console.log(reply)
  })
  latest = null
  send({ op: 'subscribe' })
  await until(() => latest)
}
function send(msg) {
  socket.write(JSON.stringify(msg) + '\n')
}
async function stop() {
  socket.destroy()
  child.kill()
  await once(child, 'exit')
}
try {
  await boot()
  const root = resolve('dist')
  for (let i = 0; i < 2; i++) {
    home = null
    send({ op: 'home', root, port })
    await until(() => home)
    assert.equal(home, url)
  }
  assert.equal((await fetch(url + '__bule-life', { method: 'POST', body: '{}' })).status, 403)
  assert.equal((await fetch(url + '__bule-key')).status, 403)
  assert.equal((await fetch(url + '.bule/memories.json')).status, 404)
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const context = await browser.newContext()
  async function open() {
    const page = await context.newPage()
    page.on('pageerror', (e) => {
      console.log(e)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text())
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => localStorage.getItem('bule.memory.v1') && document.querySelector('#mood')?.textContent
    )
    return page
  }
  const saved = defaults()
  saved.items = saved.items.filter((i) => i.type !== 'tree')
  saved.settings.weather = 'rain'
  saved.settings.auto = false
  saved.journal = [{ at: 1711111111000, text: '完成专注 · 15 分钟' }]
  await context.addInitScript((room) => {
    if (!localStorage.getItem('bule.room.v1')) localStorage.setItem('bule.room.v1', JSON.stringify(room))
  }, saved)
  let page = await open()
  await until(() => latest.days === 1)
  assert.equal(latest.weather, 'rain')
  assert.deepEqual(JSON.parse(readFileSync(dir + '/memories.before-bule.json')), old)
  const store = (p = page) => p.evaluate(() => JSON.parse(localStorage.getItem('bule.room.v1')))
  assert.deepEqual((await store()).items, saved.items)
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('bule.room.v1.before-bule'))),
    saved
  )
  const click = (id, p = page) =>
    p
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click({ timeout: 6000 })
  const mood = async (text) =>
    page.waitForFunction((t) => document.querySelector('#mood').textContent.includes(t), text, {
      timeout: 18000
    })
  send({ op: 'act', action: 'sleep' })
  await mood('睡')
  await click('play')
  await click('wake')
  await until(() => latest.event.action === 'wake')
  await click('play')
  await click('sleep')
  await until(() => latest.event.action === 'sleep')
  await mood('睡')
  send({ op: 'act', action: 'wake' })
  await mood('睡醒')
  await click('weather')
  await page.locator('[data-key=snow]').click()
  await until(() => latest.weather === 'snow')
  await page.keyboard.press('Escape')
  await page.close()
  send({ op: 'act', action: 'read' })
  await until(() => latest.event.action === 'read')
  page = await open()
  await mood('阅读')
  await click('focus')
  await page.locator('dialog input').fill('1')
  await click('start')
  await until(() => latest.timer?.minutes === 1)
  const end = latest.timer.end
  console.log('Migration, sleep, wake, weather, restore and focus start passed')
  send({ op: 'pause', id: latest.event.id })
  await until(() => latest.timer.paused > 0)
  await page.waitForFunction(() => document.querySelector('#session').innerText.includes('暂停'))
  const left = latest.timer.paused
  await wait(1100)
  await click('pause')
  await until(() => latest.timer.paused === 0)
  assert.ok(latest.timer.end - end >= 1000 && Math.abs(latest.timer.end - Date.now() - left) < 600)
  const due = latest.timer.end
  await browser.close()
  browser = null
  await stop()
  await boot()
  assert.equal(latest.timer.end, due)
  await wait(Math.max(0, due - Date.now() - 300))
  await until(() => latest.event.action === 'celebrate')
  assert.ok(Math.abs(Date.now() - due) < 800)
  assert.equal(latest.today, 1)
  send({ op: 'refresh' })
  await wait(200)
  assert.equal(latest.journal.filter((x) => x.text === '完成专注 · 1 分钟').length, 1)
  assert.deepEqual(JSON.parse(readFileSync(dir + '/memories.json')).sessions, {
    ...old.sessions,
    1711111111000: 15,
    [due]: 1
  })
  assert.deepEqual(errors, [])
  console.log('Closed browser, restarted daemon, real 60s deadline, pause and single credit passed')
} finally {
  await browser?.close()
  if (child?.exitCode === null && !child?.signalCode) await stop()
}
