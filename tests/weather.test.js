import assert from 'node:assert/strict'
import test from 'node:test'
import { forecast, weatherFor } from '../service/forecast.js'
import { initial, reduce, snapshot } from '../service/engine.js'
import { daylight, localClock, setReport, skyWeights } from '../src/daylight.js'
import { climate, routine } from '../src/life.js'
import { labelFor } from '../src/habits.js'
import { defaults, restore } from '../src/layout.js'

const now = Date.parse('2026-06-20T22:45Z')
const midnight = Date.parse('2026-06-19T23:00Z') / 1000
const sample = (code = 3, temp = 20) => ({
  op: 'forecast',
  city: 'London',
  data: {
    timezone: 'Europe/London',
    latitude: 51.5,
    longitude: -0.1,
    current: { weather_code: code, temperature_2m: temp, time: now / 1000 },
    daily: {
      time: [midnight, midnight + 86400],
      sunrise: [midnight + 17100, midnight + 86400 + 17160],
      sunset: [midnight + 76800, midnight + 86400 + 76920],
      daylight_duration: [59700, 59760]
    }
  }
})
test('Open-Meteo 所有天气码与异常数据', () => {
  for (const [name, codes] of Object.entries({
    clear: [0, 1],
    cloudy: [2, 3],
    fog: [45, 48],
    rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82],
    snow: [71, 73, 75, 77, 85, 86],
    storm: [95, 96, 97, 99]
  }))
    for (const code of codes) assert.equal(weatherFor(code), name)
  for (const bad of [sample(200), sample(0, null), sample(3, NaN), { data: {} }])
    assert.throws(() => forecast(bad, now))
  assert.throws(() => forecast(sample(), now + 7200000))
})
test('当地日照随日期和纬度变化，四段渐变连续，支持极昼极夜及夏令时', () => {
  const report = forecast(sample(), now)
  const day = report.days['2026-06-20']
  assert.equal(day.rise, 285)
  assert.equal(day.set, 1280)
  assert.ok(day.twilight >= 43 && day.twilight <= 52)
  assert.equal(daylight(day.rise - day.twilight - 1, day).phase, 'night')
  assert.equal(daylight(day.rise - day.twilight, day).phase, 'dawn')
  assert.equal(daylight(day.set + day.twilight, day).phase, 'night')
  for (const [i, minute] of daylight(0, day).moments.entries()) {
    assert.equal(daylight(minute, day).phase, ['dawn', 'day', 'dusk', 'night'][i])
  }
  let previous = skyWeights(daylight(1439, day).solarHour)
  for (let m = 0; m < 1440; m++) {
    const weights = skyWeights(daylight(m, day).solarHour)
    assert.ok(Math.abs(Object.values(weights).reduce((a, b) => a + b) - 1) < 1e-9)
    for (const key in weights) assert.ok(Math.abs(weights[key] - previous[key]) < 0.06)
    previous = weights
  }
  for (const [duration, phase] of [
    [0, 'night'],
    [86400, 'day']
  ]) {
    const polar = sample()
    polar.data.daily.daylight_duration[0] = duration
    const sun = forecast(polar, now).days['2026-06-20']
    for (const minute of [0, 600, 1380]) assert.equal(daylight(minute, sun).phase, phase)
  }
  assert.equal(localClock(Date.parse('2026-03-29T00:59Z'), 'Europe/London').minute, 59)
  assert.equal(localClock(Date.parse('2026-03-29T01:00Z'), 'Europe/London').minute, 120)
})
test('同一快照驱动菜单和网页，跨日、离线缓存、位置变更、权限撤销与手动锁定', () => {
  const s = initial(null, now)
  const apply = (c) => reduce(s, c, now)
  apply({ op: 'settings', weather: 'local', auto: false })
  apply({ ...sample(), web: true })
  assert.equal(snapshot(s, now).degrees, '')
  apply(sample(75, -4.7))
  const native = snapshot(s, now)
  const web = snapshot(s, now, true)
  const settings = { ...web.settings }
  setReport(settings, web.report)
  const sky = climate(settings, now)
  assert.deepEqual(native.weights, sky.weights)
  assert.equal(native.degrees, '-5°C')
  assert.equal(native.clock, '23:45')
  assert.equal(native.weather, 'snow')
  assert.equal(native.phase, 'night')
  assert.equal(native.sunlight, '日出 04:45 · 日落 21:20')
  assert.doesNotMatch(JSON.stringify(web), /latitude|longitude/)
  assert.doesNotMatch(JSON.stringify(s), /London|latitude|longitude|temperature/)
  assert.equal(restore(JSON.stringify(s.room)).settings.weather, 'local')
  assert.equal(snapshot(s, now + 1800000).sunlight, '日出 04:46 · 日落 21:22')
  apply({ op: 'settings', fixedMinute: 285 })
  apply(sample(95, 8.1))
  assert.equal(snapshot(s, now).phase, 'dawn')
  assert.equal(snapshot(s, now).weather, 'storm')
  apply({ op: 'forecast', issue: 'network' })
  assert.match(snapshot(s, now).status, /缓存/)
  assert.equal(snapshot(s, now).degrees, '8°C')
  assert.equal(snapshot(s, now + 21600000).degrees, '')
  apply({ op: 'forecast', issue: 'loading', moved: true })
  assert.equal(snapshot(s, now).zone, undefined)
  apply(sample())
  apply({ op: 'forecast', issue: 'denied' })
  assert.match(snapshot(s, now).status, /未授权/)
  assert.equal(snapshot(s, now, true).report.city, undefined)
  apply(sample())
  apply({ op: 'settings', weather: 'clear' })
  apply(sample(85))
  assert.equal(snapshot(s, now).clock, '04:45')
  assert.equal(snapshot(s, now).weather, 'clear')
  assert.equal(snapshot(s, now, true).report, undefined)
  apply({ op: 'settings', fixedMinute: -1 })
  assert.equal(snapshot(s, now).clock, '06:45')
  for (const weather of ['auto', 'clear', 'cloudy', 'snow', 'storm', 'rain', 'fog', 'local']) {
    const old = defaults()
    old.settings.weather = weather
    assert.equal(restore(JSON.stringify(old)).settings.weather, weather)
  }
})
test('气温影响随机活动与互动，清晨唤醒仍保留专注优先级', () => {
  const count = (temperature, action) =>
    Array.from({ length: 1000 }, (_, i) =>
      routine(13, 'clear', '', () => i / 1000, { local: true, hour: 13, phase: 'day', temperature })
    ).filter((a) => a === action).length
  assert.ok(count(2, 'drink') > count(18, 'drink'))
  assert.ok(count(34, 'water') > count(18, 'water'))
  assert.match(labelFor('drink', { temperature: 2 }), /暖手/)
  assert.match(labelFor('water', { temperature: 34 }), /补水/)
  const s = initial(null, now)
  reduce(s, { op: 'settings', weather: 'local' }, now)
  reduce(s, sample(), now)
  reduce(s, { op: 'act', action: 'sleep' }, now)
  reduce(s, { op: 'settings', fixedMinute: 310 }, now)
  assert.equal(s.event.action, 'wake')
  reduce(s, { op: 'start', kind: 'focus', minutes: 25 }, now)
  reduce(s, sample(97), now)
  assert.equal(s.event.action, 'focus')
})
