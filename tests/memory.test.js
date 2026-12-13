import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dateKey, emptyMemory, visit, summary, mergeMemory, festivals, fromJournal } from '../src/memory.js'
import { weatherLine } from '../src/habits.js'
const at = (day) => Date.parse(day + 'T04:00:00Z')
test('香港午夜换日，同一天只问候一次，缺席日不计数', () => {
  const m = emptyMemory()
  const before = Date.parse('2026-12-12T15:59:59Z')
  const first = visit(m, before)
  assert.equal(dateKey(before), '2026-12-12')
  assert.equal(visit(m, before), null)
  assert.notEqual(visit(m, before + 1000).message, first.message)
  visit(m, at('2026-12-16'))
  assert.equal(summary(m).first, '2026-12-12')
  assert.equal(summary(m).count, 3)
  assert.equal(m.visits['2026-12-15'], undefined)
})
test('节日按公历或农历匹配，累计相伴和相遇周年独立记录', () => {
  assert.equal(festivals('2026-12-25')[0][2], 'present')
  assert.equal(festivals('2027-02-05')[0][0], '除夕')
  assert.equal(festivals('2027-02-06')[0][0], '春节')
  assert.equal(festivals('2027-02-20')[0][0], '元宵节')
  assert.deepEqual(festivals('2027-02-01'), [])
  assert.equal(festivals('2026-09-25')[0][2], 'moon')
  const m = emptyMemory()
  for (let i = 0; i < 7; i++) visit(m, at('2026-03-01') + 86400000 * i * 2)
  assert.ok(m.visits['2026-03-13'].events.includes('相伴 7 天'))
  assert.ok(visit(m, at('2027-03-01')).events.includes('相遇 1 周年'))
})
test('只从旧足迹恢复完整专注，重复合并不累加，来访与专注日期独立', () => {
  const end = at('2026-12-11')
  const legacy = fromJournal([
    { at: end, text: '完成专注 · 25 分钟' },
    { at: end + 1, text: '提前结束专注 · 2 分钟' },
    { at: end + 2, text: '完成休息 · 5 分钟' }
  ])
  const m = mergeMemory(legacy, legacy, { sessions: { [end + 10000]: 45 } })
  assert.deepEqual(summary(m), { first: undefined, count: 0, minutes: 70, byDay: { '2026-12-11': 70 } })
  visit(m, at('2026-12-12'))
  assert.deepEqual(mergeMemory(m, m), m)
})

test('昨天完成专注后，再次见面能记得学习时长', () => {
  const m = emptyMemory()
  visit(m, at('2026-12-12'))
  m.sessions[at('2026-12-12')] = 25
  assert.match(visit(m, at('2026-12-13')).message, /25 分钟/)
})

test('多年记录不会被 300 条足迹上限截断，恢复后仍然可去重', () => {
  const m = emptyMemory()
  for (let i = 0; i < 410; i++) {
    const timestamp = at('2025-01-01') + i * 86400000
    visit(m, timestamp)
    m.sessions[timestamp + 1000] = 25
  }
  const copy = mergeMemory(JSON.parse(JSON.stringify(m)), m)
  assert.equal(summary(copy).count, 410)
  assert.equal(summary(copy).minutes, 410 * 25)
  assert.equal(summary(copy).first, '2025-01-01')
  assert.equal(visit(copy, at('2025-01-01')), null)
})

test('条件化语料按天气、家具、断签与季节变化，且连续 7 天问候不重复', () => {
  const m = emptyMemory()
  const items = [{ type: 'candle' }, { type: 'nightLamp' }, { type: 'memo' }]
  const seen = new Set()
  for (let i = 0; i < 8; i++) {
    const entry = visit(m, at('2026-04-01') + i * 86400000, {
      sky: { weather: i % 2 ? 'rain' : 'clear', phase: 'dusk', hour: 18 },
      items,
      lights: true
    })
    if (i > 0) assert.ok(!seen.has(entry.message), '重复问候: ' + entry.message)
    seen.add(entry.message)
  }
  const back = visit(m, at('2026-04-20'), { sky: { weather: 'clear', phase: 'day', hour: 12 }, items })
  assert.match(back.message, /好久不见|离开|回来/)
  assert.match(weatherLine('visit', { weather: 'clear' }, { item: 'candle' }), /烛光|火苗/)
  assert.match(weatherLine('drink', { weather: 'clear', local: true, temperature: 4 }), /捂捂手|暖起来/)
  assert.equal(weatherLine('idle', { weather: 'clear' }), undefined)
})
