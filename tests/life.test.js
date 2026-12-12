import { test } from 'node:test'
import assert from 'node:assert/strict'
import { climate, routine, record, logLimit, remaining, newTimer, togglePause } from '../src/life.js'
import { defaults, valid, restore, free, solids } from '../src/layout.js'

test('香港时间跨日，锁定时刻，四段光照与模拟天气', () => {
  const now = Date.UTC(2026, 11, 12, 17, 5)
  const s = defaults().settings
  assert.equal(climate(s, now).minute, 65)
  for (const [hour, phase] of [
    [7, 'dawn'],
    [12, 'day'],
    [18, 'dusk'],
    [23, 'night']
  ]) {
    s.fixedMinute = hour * 60
    s.weather = 'auto'
    assert.equal(climate(s, now).phase, phase)
    assert.equal(climate(s, now).minute, hour * 60)
    assert.deepEqual(climate(s, now), climate(s, now + 1000))
  }
  const summer = Array.from(
    { length: 80 },
    (_, i) => climate({ ...s, weather: 'auto' }, Date.UTC(2026, 6, 15) + i * 2700000).weather
  )
  assert.ok(!summer.includes('snow') && summer.includes('rain') && summer.includes('storm'))
  const winter = Array.from(
    { length: 80 },
    (_, i) => climate({ ...s, weather: 'auto' }, Date.UTC(2026, 11, 15) + i * 2700000).weather
  )
  assert.ok(winter.includes('snow'))
})
test('作息有偏好也有随机性，不会整夜只睡觉', () => {
  const sample = (h) => Array.from({ length: 100 }, (_, i) => routine(h, 'clear', '', () => i / 100))
  assert.equal(sample(2).filter((a) => a === 'sleep').length, 76)
  assert.ok(sample(2).includes('read'))
  assert.ok(!sample(12).includes('sleep'))
  assert.ok(sample(8).includes('drink') && sample(11).includes('study'))
  assert.ok(sample(23).includes('sleep') && sample(19).includes('watch'))
})
test('旧房扩建不覆盖家具，墙饰归位，删除床后不再追加', () => {
  const old = defaults()
  delete old.version
  old.items = old.items.filter((i) => i.type !== 'bed')
  old.items.push({ id: 'occupied', type: 'stool', x: 4.93, z: 2.58, r: 0, y: 0 })
  old.settings = { snow: false }
  old.items.find((i) => i.type === 'clock').z = -4.29
  const data = restore(JSON.stringify(old))
  assert.equal(data.settings.weather, 'clear')
  assert.ok(data.items.every((i) => valid(i, data.items)))
  assert.ok(free(data.position, solids(data.items)))
  assert.equal(data.items.find((i) => i.type === 'clock').z, -4.79)
  assert.ok(data.items.some((i) => i.type === 'bed'))
  data.items = data.items.filter((i) => i.type !== 'bed')
  assert.deepEqual(restore(JSON.stringify(data)), data)
})
test('专注时间按截止时间校正，可暂停、恢复、跨刷新，足迹有上限', () => {
  const data = defaults()
  data.timer = newTimer('focus', 25, 1000)
  togglePause(data.timer, 61000)
  assert.equal(remaining(data.timer, 3000000), 24 * 60000)
  for (let n = 1; n <= 400; n++) record(data, '活动', n)
  const saved = restore(JSON.stringify(data))
  assert.equal(saved.journal.length, logLimit)
  assert.equal(saved.journal[0].at, 400)
  togglePause(saved.timer, 3000000)
  assert.equal(remaining(saved.timer, 3060000), 23 * 60000)
  assert.equal(remaining(saved.timer, 5000000), 0)
})
