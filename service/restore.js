import { readFileSync, writeFileSync, existsSync, copyFileSync, mkdirSync, renameSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { restore } from '../src/layout.js'
import { validTimer } from '../src/life.js'
import { mergeMemory } from '../src/memory.js'
import { address } from './web.js'
import { moods } from '../src/habits.js'
import { createServer } from 'node:net'
import { once } from 'node:events'

export async function recover(dir, backup) {
  const s = JSON.parse(readFileSync(backup, 'utf8'))
  if (
    s.version !== 1 ||
    !Object.hasOwn(moods, s.event?.action) ||
    !s.memory?.sessions ||
    !s.memory?.visits ||
    !Array.isArray(s.room?.items) ||
    !Array.isArray(s.room?.journal) ||
    (s.room.timer && !validTimer(s.room.timer)) ||
    JSON.stringify(s.room.items) !== JSON.stringify(restore(JSON.stringify(s.room)).items)
  )
    throw Error('备份格式错误，未修改存档')
  const lock = createServer((socket) => socket.destroy())
  lock.listen(address(dir))
  try {
    await once(lock, 'listening')
  } catch {
    throw Error('请完全退出 BULE、关闭网页并等 30 秒后再恢复')
  }
  try {
    const copy = join(dir, 'before-restore-' + Date.now())
    mkdirSync(copy, { mode: 0o700 })
    for (const name of ['life.json', 'memories.json']) {
      if (existsSync(join(dir, name))) copyFileSync(join(dir, name), join(copy, name))
    }
    // Recover layout and activity, but keep valid later calendar entries and completed timers.
    let present
    try {
      present = JSON.parse(readFileSync(join(dir, 'memories.json'), 'utf8'))
    } catch {}
    s.memory = mergeMemory(present, s.memory)
    if (
      s.room.timer &&
      (s.memory.sessions[s.room.timer.end] || (!s.room.timer.paused && s.room.timer.end < Date.now()))
    ) {
      s.room.timer = null
      s.event = { action: 'idle', id: s.event.id + 1, at: Date.now(), until: Date.now() + 6000 }
    }
    s.settingsChanged = s.timerChanged = s.layoutChanged = Date.now()
    for (const [name, body] of [
      ['life.json', s],
      ['memories.json', s.memory]
    ]) {
      const tmp = join(copy, name + '.tmp')
      writeFileSync(tmp, JSON.stringify(body) + '\n', { mode: 0o600, flush: true })
      renameSync(tmp, join(dir, name))
    }
    return copy
  } finally {
    lock.close()
  }
}
if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const arg = process.argv[2]
  if (!arg) throw Error('请指定一份 life.day-*.json 文件')
  console.log('恢复完成，原文件保存在', await recover(resolve('.bule'), resolve(arg)))
}
