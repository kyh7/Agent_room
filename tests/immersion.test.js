import test from 'node:test'
import assert from 'node:assert/strict'
import { checked, clockLines } from '../src/preferences.js'
import { mixPrefs, levels, selectPreset } from '../src/mixer.js'
import { defaults, restore } from '../src/layout.js'
import { climate } from '../src/life.js'
import { initial, reduce } from '../service/engine.js'
import { director, compose, clearSight } from '../src/director.js'
import { solar } from '../src/lighting.js'
import { dateKey } from '../src/memory.js'

test('日照随小时连续变化，跨午夜首尾一致，正午投影更短', () => {
  const morning = solar(7),
    noon = solar(12),
    sunset = solar(17.5)
  assert.ok(morning.x < 0 && sunset.x > 0 && noon.y > morning.y && noon.y > sunset.y)
  for (let m = 0; m < 1440; m++) {
    const a = solar(m / 60),
      b = solar(((m + 1) % 1440) / 60)
    for (const key in a) assert.ok(Math.abs(a[key] - b[key]) < 0.04)
  }
})
test('已有的关灯、音量、雾天、自定义家具在恢复时不会被自动偏好覆盖', () => {
  const d = defaults()
  d.items[2].r = 7
  d.settings = { lights: false, volume: 0.12, weather: 'fog', ambience: true }
  const out = restore(JSON.stringify(d))
  assert.equal(out.settings.smartLights, false)
  assert.deepEqual(d.items, out.items)
  assert.equal(out.settings.weather, 'fog')
  assert.equal(out.settings.volume, 0.12)
  assert.equal(out.settings.eco, false)
  d.settings.eco = true
  assert.equal(restore(JSON.stringify(d)).settings.eco, true)
  assert.equal(checked('idle', '12'), 0)
  assert.equal(checked('mode', 'broken'), 'room')
  assert.equal(checked('opacity', 4), 1)
})
test('时钟显示锁定时刻，日期和统计独立按香港真实日期结算', () => {
  const now = Date.UTC(2026, 11, 12, 17)
  const p = { twelve: true, date: true, week: true, days: true, focus: true }
  const memory = {
    visits: { [dateKey(now)]: {}, '2026-12-10': {} },
    sessions: { [now - 86400000]: 30, [now]: 15 }
  }
  const lines = clockLines(p, climate({ weather: 'clear', fixedMinute: 30 }), memory, now)
  assert.equal(lines[0], '12:30 AM')
  assert.match(lines[1], /12月13日.*星期日/)
  assert.match(lines[2], /第 2 天.*15 分钟/)
})
test('独立音轨、预设与临时晚安声场相互隔离', () => {
  const d = defaults(),
    s = d.settings,
    m = mixPrefs(null)
  const sky = { weather: 'fog', phase: 'day' }
  assert.ok(Object.values(levels(s, m, sky)).every((v) => v === 0))
  s.ambience = true
  assert.ok(levels(s, m, sky).horn > 0)
  assert.equal(levels(s, m, sky).rain, 0)
  selectPreset(m, s, 'study')
  const before = levels(s, m, sky)
  assert.deepEqual(
    Object.keys(before).filter((k) => before[k]),
    ['rain', 'page', 'piano']
  )
  const temp = levels(s, m, sky, { lullaby: 'waves', gain: 0.26 })
  assert.equal(temp.waves, 0.26)
  assert.equal(temp.rain, 0)
  assert.deepEqual(levels(s, m, sky), before)
  selectPreset(m, s, 'quiet')
  assert.equal(s.music, false)
  assert.equal(m.channels.cup.on, true)
})
test('自定义床位、障碍与锁定运镜不改写用户镜头', () => {
  const d = defaults(),
    before = { ...d.camera }
  const bed = d.items.find((i) => i.type === 'bed')
  bed.x = 1
  bed.r = 2
  const bule = { target: bed, intent: 'sleep', path: [], p: { position: { x: 1, y: 1, z: 1 } } }
  const close = compose('bed', bule, d.items)
  assert.ok(Math.abs(close.cx - 1) < 0.3)
  assert.equal(
    clearSight({ ...close, yaw: 0, pitch: 0.2 }, [{ type: 'shelf', x: close.cx, z: close.cz + 1, y: 0 }]),
    false
  )
  const cam = director('cinema', { motion: true, interval: 2 }, bule, d)
  cam.tick(4)
  const mid = { ...cam.pose }
  assert.ok(mid.detail > 0 && mid.detail < 1)
  cam.lock()
  cam.tick(190)
  assert.deepEqual(cam.pose, mid)
  cam.lock()
  cam.tick(6)
  assert.equal(cam.pose.detail, 1)
  assert.deepEqual(d.camera, before)
})
test('共享服务只延长当前活动，休息期间允许探索且专注不会被晚安中断', () => {
  const t = Date.now(),
    s = initial(null, t)
  reduce(s, { op: 'act', action: 'study' }, t)
  const old = s.event.id
  reduce(s, { op: 'refresh', sustain: old }, s.event.until - 1)
  assert.ok(s.event.until >= t + 36000)
  reduce(s, { op: 'start', kind: 'focus', minutes: 1 }, t + 40000)
  reduce(s, { op: 'act', action: 'sleep' }, t + 41000)
  assert.equal(s.event.action, 'focus')
  reduce(s, { op: 'refresh', sustain: old }, t + 42000)
  assert.equal(s.event.until, null)
  reduce(s, { op: 'refresh' }, t + 100001)
  assert.equal(s.memory.sessions[t + 100000], 1)
  reduce(s, { op: 'start', kind: 'break', minutes: 5 }, t + 101000)
  reduce(s, { op: 'refresh' }, t + 150000)
  assert.equal(s.event.action, 'idle')
  assert.equal(s.room.timer.kind, 'break')
})
