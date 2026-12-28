import test from 'node:test'
import assert from 'node:assert/strict'
import { rmSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initial, reduce, snapshot } from '../service/engine.js'
import { recover } from '../service/restore.js'
import { defaults } from '../src/layout.js'
import { visit } from '../src/memory.js'
import { activityDuration, arriveAction } from '../src/habits.js'

const now = Date.parse('2026-12-24T15:59:30Z')
test('跨日、休眠恢复和多端过期重报只计时一次', () => {
  const s = initial(null, now)
  reduce(s, { op: 'visit' }, now)
  reduce(s, { op: 'start', kind: 'focus', minutes: 1 }, now)
  const copy = structuredClone(s.room)
  const wake = now + 9 * 3600000
  reduce(s, { op: 'refresh' }, wake)
  for (let i = 0; i < 3; i++) reduce(s, { op: 'join', room: copy }, wake + i)
  assert.equal(snapshot(s, wake).occasion, '圣诞节')
  assert.equal(snapshot(s, wake).today, 1)
  assert.equal(snapshot(s, wake).days, 1)
  assert.equal(s.room.timer, null)
  assert.deepEqual(s.memory.sessions, { [now + 60000]: 1 })
  assert.equal(s.room.journal.filter((x) => x.text === '完成专注 · 1 分钟').length, 1)
  reduce(s, { op: 'visit' }, wake + 5)
  assert.equal(snapshot(s, wake).days, 2)
  assert.equal(snapshot(s, wake).festival, 'present')
})
test('后台自主作息、固定时刻、叫醒保护和关闭探索', () => {
  const s = initial(null, now)
  reduce(s, {}, now + 7000)
  assert.notEqual(s.event.action, 'idle')
  reduce(s, { op: 'act', action: 'sleep' }, now + 8000)
  assert.equal(s.event.item, 'starBed')
  reduce(s, { op: 'settings', fixedMinute: 480, auto: false }, now + 9000)
  assert.equal(s.event.action, 'wake')
  reduce(s, { op: 'act', action: 'sleep' }, now + 10000)
  reduce(s, { op: 'act', action: 'happy' }, now + 11000)
  assert.equal(s.event.action, 'wake')
  assert.equal(s.awake, now + 86000)
  reduce(s, {}, now + 20000)
  reduce(s, {}, now + 40000)
  assert.equal(s.event.action, 'idle')
  assert.equal(s.event.until, null)
})
test('离线暂停可恢复，过期指令不会终止新专注', () => {
  const s = initial(null, now)
  reduce(s, { op: 'start', kind: 'focus', minutes: 25 }, now)
  const original = structuredClone(s.room.timer)
  const room = structuredClone(s.room)
  room.timer.paused = 1499000
  room.timer.end = 0
  reduce(s, { op: 'join', room, baseTimer: original, timerAt: now + 1000 }, now + 5000)
  assert.equal(s.event.action, 'pause')
  const id = s.event.id
  reduce(s, { op: 'stop', id }, now + 6000)
  reduce(s, { op: 'start', kind: 'focus', minutes: 1 }, now + 7000)
  reduce(s, { op: 'stop', id }, now + 8000)
  assert.equal(s.room.timer.minutes, 1)
  assert.deepEqual(s.memory.sessions, {})
})
test('迁移浏览器房间与旧专注，空白浏览器不会盖掉原布置', () => {
  const s = initial(null, now)
  const fresh = defaults()
  reduce(s, { op: 'join', room: fresh, legacy: false }, now)
  const room = defaults()
  room.items.pop()
  room.settings.weather = 'storm'
  room.journal = [{ at: now - 1000, text: '完成专注 · 25 分钟' }]
  reduce(s, { op: 'join', room, legacy: true }, now + 5)
  reduce(s, { op: 'join', room: fresh, legacy: true }, now + 6)
  assert.deepEqual(s.room.items, room.items)
  assert.equal(snapshot(s, now + 10).weather, 'storm')
  assert.equal(snapshot(s, now + 10).today, 25)
})
test('恢复前归档旧文件，保留后续日历和暂停状态，拒绝损坏的备份', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bule-restore-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const backup = initial(null, now)
  reduce(backup, { op: 'start', kind: 'focus', minutes: 1 }, now)
  reduce(backup, { op: 'pause', id: backup.event.id }, now + 1234)
  const latest = initial(null, now)
  visit(latest.memory, now + 86400000)
  const src = join(dir, 'life.day-1.json')
  writeFileSync(src, JSON.stringify(backup))
  writeFileSync(join(dir, 'life.json'), JSON.stringify(latest))
  writeFileSync(join(dir, 'memories.json'), JSON.stringify(latest.memory))
  const copy = await recover(dir, src)
  assert.deepEqual(JSON.parse(readFileSync(join(copy, 'life.json'))), latest)
  const loaded = JSON.parse(readFileSync(join(dir, 'life.json')))
  assert.deepEqual(loaded.memory, latest.memory)
  assert.equal(loaded.room.timer.paused, 58766)
  writeFileSync(src, '{}')
  await assert.rejects(recover(dir, src))
  assert.deepEqual(loaded, JSON.parse(readFileSync(join(dir, 'life.json'))))
})

test('点击地板移动只小概率开心、不计入摸头连点，且开心时长不会拖长', () => {
  assert.equal(activityDuration('happy'), 1.8)
  assert.equal(
    arriveAction(() => 0.1),
    'happy'
  )
  assert.equal(
    arriveAction(() => 0.5),
    'idle'
  )
  const s = initial(null, now)
  reduce(s, { op: 'act', action: 'come', dest: { x: 0.5, z: 1 } }, now)
  assert.ok(['idle', 'happy'].includes(s.event.after))
  assert.ok(s.event.until - now <= 2500)
  assert.equal(s.taps, undefined)
})
