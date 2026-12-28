import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { initial, reduce } from '../service/engine.js'
import { checkpoint, migrate } from '../service/persistence.js'
import { dial } from '../service/web.js'
import { journalHistory, record } from '../src/life.js'
import { restore } from '../src/layout.js'
import { visit } from '../src/memory.js'

const now = Date.parse('2026-12-24T04:00:00Z')
test('日常只留最近 100 条，问候与完成记录共 200 条，旧档裁剪前先恢复全部专注', () => {
  const s = initial(null, now)
  visit(s.memory, now)
  for (let i = 0; i < 250; i++) s.room.journal.unshift({ at: now + i, text: '完成专注 · 25 分钟' })
  const old = structuredClone(s.room)
  migrate(s, null)
  record(s.room, 'BULE 说「平安夜快乐」', now + 500)
  for (let i = 0; i < 450; i++) record(s.room, '散步', now + 1000 + i)
  for (let i = 0; i < 2; i++) reduce(s, { op: 'join', room: old }, now + 1500)
  assert.equal(s.room.journal.length, 300)
  assert.equal(s.room.journal[99].at, now + 1350)
  assert.match(s.room.journal[100].text, /平安夜/)
  assert.equal(Object.keys(s.memory.sessions).length, 250)
  assert.deepEqual(s.memory.visits['2026-12-24'].events, ['平安夜'])
  assert.deepEqual(restore(JSON.stringify(s.room)).journal, s.room.journal)
})
test('只合并五分钟内的同类自动活动，不跨香港日期，不重复导入旧计数', () => {
  const data = { journal: [] }
  record(data, '喝水', now, true)
  const old = structuredClone(data.journal)
  record(data, '散步', now + 10000, true)
  record(data, '喝水', now + 20000)
  record(data, '喝水', now + 299999, true)
  data.journal = journalHistory([...old, ...data.journal])
  assert.equal(data.journal.length, 3)
  assert.equal(data.journal[0].count, 2)
  assert.equal(data.journal[1].count, undefined)
  record(data, '喝水', now + 300000, true)
  assert.equal(data.journal.length, 4)
  const midnight = Date.parse('2026-12-24T16:00:00Z')
  record(data, '散步', midnight - 1, true)
  record(data, '散步', midnight, true)
  assert.equal(data.journal.length, 6)
  assert.deepEqual(journalHistory([{ at: now, text: 'test', count: 'invalid', since: -1 }]), [
    { at: now, text: 'test' }
  ])
})
test('连续变化不推迟五分钟期限，重要操作、跨日、时钟回拨和退出补存', () => {
  let writes = 0
  const c = checkpoint(() => writes++)
  for (let i = 0; i < 300; i++) {
    c.before(now + i * 1000)
    c.mark(now + i * 1000, false)
  }
  assert.equal(writes, 0)
  assert.equal(c.due, now + 300000)
  c.before(c.due)
  assert.equal(writes, 1)
  c.mark(now + 301000, true)
  assert.equal(writes, 2)
  const midnight = Date.parse('2026-12-24T16:00:00Z')
  c.mark(midnight - 500, false)
  c.before(midnight)
  assert.equal(writes, 3)
  c.mark(midnight, false)
  c.before(now)
  assert.equal(writes, 4)
  c.mark(now, false)
  c.flush(now)
  c.flush(now)
  assert.equal(writes, 5)
  assert.equal(c.due, Infinity)
})
test('实际服务延后自主动作，按需发送足迹，设置立即保存，退出补存', { timeout: 10000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bule-io-'))
  const file = join(dir, 'life.json')
  const read = () => JSON.parse(readFileSync(file))
  const s = initial(null, Date.now())
  record(s.room, '测试', Date.now())
  s.event.until = Date.now() - 1
  writeFileSync(file, JSON.stringify(s))
  writeFileSync(join(dir, 'memories.json'), JSON.stringify(s.memory))
  const child = spawn(process.execPath, ['service/server.js', dir], { stdio: 'inherit' })
  const done = once(child, 'exit')
  let conn
  t.after(async () => {
    conn?.destroy()
    if (child.exitCode === null && !child.signalCode) child.kill()
    await done
    rmSync(dir, { recursive: true, force: true })
  })
  const send = (data) => conn.write(JSON.stringify(data) + '\n')
  for (let attempt = 0; !conn; attempt++) {
    try {
      conn = await dial(dir)
    } catch (e) {
      if (attempt >= 80 || !['ENOENT', 'ECONNREFUSED'].includes(e.code)) throw e
      await wait(25)
    }
  }
  const lines = createInterface({ input: conn })[Symbol.asyncIterator]()
  const next = async (accept = () => true) => {
    for (;;) {
      const view = JSON.parse((await lines.next()).value)
      if (accept(view)) return view
    }
  }
  send({ op: 'subscribe', compact: true })
  const initialView = await next()
  assert.deepEqual(initialView.journal, [])
  assert.ok(initialView.rev > read().rev)
  send({ op: 'journal', visible: true })
  await next((view) => view.journal.some((e) => e.text === '测试'))
  send({ op: 'settings', weather: 'rain' })
  const saved = await next((view) => view.settings.weather === 'rain')
  assert.equal(read().rev, saved.rev)
  assert.equal(read().room.settings.weather, 'rain')
  send({ op: 'act', action: 'read' })
  const activity = await next((view) => view.event.action === 'read' && view.rev > saved.rev)
  await wait(Math.max(0, activity.event.until - Date.now() - 35000))
  send({ op: 'refresh', sustain: activity.event.id })
  const extended = await next((view) => view.rev > activity.rev)
  assert.ok(extended.rev > read().rev)
  child.kill('SIGTERM')
  await done
  assert.equal(read().rev, extended.rev)
})
