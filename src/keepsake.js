import { mergeMemory, fromJournal, visit, dateKey } from './memory.js'

const key = 'bule.memory.v1'
function cached() {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function keepsake(journal, onArrival, onUpdate, writable = true, context) {
  let memory = mergeMemory(cached(), fromJournal(journal))
  let status = '正在读取本地记录…'
  let queue = Promise.resolve()
  let seen = ''
  function persist() {
    if (!writable) return false
    try {
      localStorage.setItem(key, JSON.stringify(memory))
      return true
    } catch {
      return false
    }
  }
  async function sync(arrival) {
    memory = mergeMemory(memory, cached())
    let greeting
    let disk = false
    if (
      !document.querySelector('meta[name=bule-service]') &&
      ['localhost', '127.0.0.1'].includes(location.hostname)
    ) {
      try {
        const body = JSON.stringify({ arrival, memory, context: arrival ? context?.() : undefined })
        const res = await fetch('./__bule-memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Bule-Room': '1' },
          body,
          // A long-running calendar can outgrow the browser's keepalive request quota.
          keepalive: new Blob([body]).size < 60000,
          signal: AbortSignal.timeout(3500)
        })
        if (!res.ok) throw Error()
        const reply = await res.json()
        if (!reply.memory?.visits || !reply.memory?.sessions) throw Error()
        memory = mergeMemory(reply.memory, memory)
        disk = true
        if (reply.arrival) greeting = memory.visits[dateKey(arrival)]
      } catch {
        /* The static build can still keep a browser-only calendar. */
      }
    }
    if (!disk && arrival) greeting = visit(memory, arrival, context?.())
    const browser = persist()
    status = disk
      ? '已保存到本机文件'
      : browser
        ? '当前仅保存在此浏览器'
        : '本地存储不可用，本次记录仅在页面内有效'
    onUpdate()
    if (greeting) onArrival(greeting)
  }
  function enqueue(at) {
    queue = queue.then(() => sync(at))
    return queue
  }
  return {
    get memory() {
      return memory
    },
    get status() {
      return status
    },
    accept(value) {
      memory = value
      persist()
      status = '已保存到本机文件'
    },
    arrive() {
      const at = Date.now()
      if (document.hidden || seen === dateKey(at)) return
      seen = dateKey(at)
      return enqueue(at)
    },
    refresh() {
      return enqueue()
    },
    focus(timer) {
      memory = mergeMemory(memory, cached(), { sessions: { [timer.end]: timer.minutes } })
      persist()
      return enqueue()
    }
  }
}
