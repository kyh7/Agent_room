import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { companion } from '../../vite.config.js'
import { dial } from '../../service/web.js'

const base = resolve('test-results/.bule')
mkdirSync(base, { recursive: true })
const dir = mkdtempSync(base + '/sky-')
const port = 52185
const server = await createServer({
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
const render = process.env.BULE_WEATHER_TEST || 'macos/.build/test-weather'
const input = []
const errors = []
let browser, client, latest
const send = (packet) => client.write(JSON.stringify(packet) + '\n')
async function until(check) {
  for (let i = 0; i < 160; i++) {
    if (latest && check(latest)) return
    await wait(75)
  }
  throw Error(String(check) + ' ' + JSON.stringify(latest?.settings) + ' ' + latest?.status)
}
try {
  await server.listen()
  client = await dial(dir, resolve('service/server.js'))
  createInterface({ input: client }).on('line', (line) => (latest = JSON.parse(line)))
  send({ op: 'subscribe' })
  send({ op: 'settings', auto: false, weather: 'clear', fixedMinute: -1 })
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 960, height: 690 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + port + '/?test')
  await page.waitForFunction(() => window.app?.sync.live && app.view.frame > 3)
  const click = (action, key) =>
    page
      .locator('[data-action="' + action + '"]' + (key ? '[data-key="' + key + '"]' : ''))
      .first()
      .click({ timeout: 5000 })
  await click('weather')
  await click('sky', 'local')
  await until((s) => s.settings.weather === 'local')
  assert.match(latest.status, /BULE.app/)
  if (process.argv.includes('--live')) {
    const data = JSON.parse(execFileSync(render, ['--live']))
    send({ op: 'forecast', data, city: '香港' })
    await until((s) => s.zone === 'Asia/Hong_Kong')
    console.log('Open-Meteo', latest.clock, latest.degrees, latest.sunlight)
  }
  const midnight = Math.floor(Date.now() / 86400000) * 86400
  function report(code, temp) {
    send({
      op: 'forecast',
      city: '测试城市',
      data: {
        latitude: 51.5,
        timezone: 'UTC',
        current: { time: Date.now() / 1000, temperature_2m: temp, weather_code: code },
        daily: {
          time: [midnight],
          sunrise: [midnight + 17400],
          sunset: [midnight + 72600],
          daylight_duration: [55200]
        }
      }
    })
  }
  report(0, 18)
  await until((s) => s.zone === 'UTC')
  await page.getByText(/日出 04:50/).waitFor()
  input.push(latest)
  await page.screenshot({ path: 'test-results/local/preferences.png' })
  await page.keyboard.press('Escape')
  send({ op: 'act', action: 'idle' })
  const scenes = [
    [290, 'dawn', 0, 'clear', 11],
    [740, 'day', 1, 'clear', 33],
    [1210, 'dusk', 0, 'clear', 19],
    [1380, 'night', 0, 'clear', 14],
    [740, 'day', 3, 'cloudy', 26],
    [290, 'dawn', 45, 'fog', 6],
    [1210, 'dusk', 61, 'rain', 15],
    [1380, 'night', 97, 'storm', 10],
    [740, 'day', 85, 'snow', -7]
  ]
  for (const [fixedMinute, phase, code, weather, temp] of scenes) {
    send({ op: 'settings', fixedMinute })
    report(code, temp)
    await until((s) => s.phase === phase && s.weather === weather && s.degrees === temp + '°C')
    input.push(latest)
    const state = latest
    await page.waitForFunction(
      ({ weather, weights, clock, degrees }) => {
        const w = app.view.room.weights
        const heading = document.querySelector('#time').textContent
        return (
          app.view.weather === weather &&
          heading.includes(clock) &&
          heading.includes(degrees) &&
          Object.entries(weights).every(([k, v]) => Math.abs(w[k] - v) < 0.03) &&
          ['cloudy', 'snow', 'fog', 'storm', 'wet'].every(
            (k) =>
              Math.abs(w[k] - Number(k === 'wet' ? ['storm', 'rain'].includes(weather) : weather === k)) <
              0.03
          )
        )
      },
      state,
      { timeout: 18000 }
    )
    assert.ok(state.weights[phase] > 0.8)
    await page.screenshot({ path: 'test-results/local/web-' + weather + '-' + phase + '.png' })
    console.log(phase, weather, state.degrees)
  }
  assert.doesNotMatch(
    await page.evaluate(() => JSON.stringify(localStorage)),
    /测试城市|latitude|longitude/
  )
  await click('weather')
  await click('live')
  await until((s) => s.settings.fixedMinute === -1)
  await click('sky', 'rain')
  await until((s) => s.settings.weather === 'rain' && !s.degrees)
  await page.getByText('跟随香港时间').waitFor()
  await click('sky', 'auto')
  await until((s) => s.settings.weather === 'auto')
  assert.deepEqual(errors, [])
  await browser.close()
  send({ op: 'settings', weather: 'local' })
  report(73, -3)
  await until((s) => s.degrees === '-3°C' && s.weather === 'snow')
  assert.doesNotMatch(readFileSync(dir + '/life.json', 'utf8'), /测试城市|latitude|longitude/)
  const panel = spawn(render, [], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = once(panel, 'exit')
  panel.stdin.end(input.map((s) => JSON.stringify(s)).join('\n') + '\n')
  assert.equal((await done)[0], 0)
  console.log('Native panels, WebGL, mode changes and background updates passed')
} finally {
  await browser?.close()
  client?.destroy()
  await server.close()
}
