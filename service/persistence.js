import { dateKey, fromJournal, mergeMemory } from '../src/memory.js'
import { journalHistory } from '../src/life.js'

// Recover legacy focus entries before applying the smaller display limits.
export function migrate(s, memory) {
  s.memory = mergeMemory(fromJournal(s.room.journal), memory, s.memory)
  s.room.journal = journalHistory(s.room.journal)
}

// A deadline is anchored to the first unsaved change. Frequent actions cannot postpone it.
export function checkpoint(write) {
  let due = Infinity,
    day
  function flush(now) {
    if (due === Infinity) return
    write(now)
    due = Infinity
  }
  return {
    get due() {
      return due
    },
    before(now) {
      if (due !== Infinity && (now >= due || dateKey(now) !== day || now < due - 300000)) flush(now)
    },
    mark(now, immediate) {
      if (due === Infinity) {
        day = dateKey(now)
        due = now + 300000
      }
      if (immediate) flush(now)
    },
    flush
  }
}
