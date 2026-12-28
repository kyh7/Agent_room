import { mergeMemory } from './memory.js'
import { storageKey } from './layout.js'

const memoryKey = 'bule.memory.v1',
  stampKey = 'bule.changes.v1'
export function backup() {
  try {
    for (const key of [storageKey, memoryKey]) {
      const value = localStorage.getItem(key)
      if (value && !localStorage.getItem(key + '.before-bule'))
        localStorage.setItem(key + '.before-bule', value)
    }
    return true
  } catch {
    return false
  }
}
let token
const request = (msg, signal) =>
  fetch('./__bule-life', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Bule-Room': token },
    body: JSON.stringify(msg),
    signal
  })
const settings = ({ settings: { weather, fixedMinute, auto } }) => ({ weather, fixedMinute, auto })
const layout = ({ items, stowed, version }) => ({ items, stowed, version })
export function connection(data, apply, offline, localMemory) {
  let live = false,
    stream,
    queue = Promise.resolve(),
    changes = {}
  let previous,
    retry,
    baseTimer = null,
    legacy = false
  function remember() {
    previous = [settings(data), layout(data), data.timer].map((x) => JSON.stringify(x))
  }
  remember()
  try {
    legacy = !!localStorage.getItem(storageKey) && !localStorage.getItem('bule.synced.v1')
    changes = JSON.parse(localStorage.getItem(stampKey)) || {}
  } catch {}
  function command(msg) {
    if (!live) return
    queue = queue
      .then(async () => {
        const res = await request(msg, AbortSignal.timeout(5000))
        if (!res.ok) throw Error()
        await res.text()
      })
      .catch(() => stream?.abort())
  }
  function changed() {
    const old = previous
    remember()
    if (live) {
      if (old[0] !== previous[0]) command({ op: 'settings', ...settings(data) })
      if (old[1] !== previous[1]) command({ op: 'layout', room: layout(data) })
    } else {
      for (const [i, key] of ['offlineAt', 'layoutAt', 'timerAt'].entries())
        if (old[i] !== previous[i]) changes[key] = Date.now()
      if (old[2] !== previous[2] && !Object.hasOwn(changes, 'baseTimer')) changes.baseTimer = baseTimer
      try {
        localStorage.setItem(stampKey, JSON.stringify(changes))
      } catch {}
    }
  }
  async function start() {
    if (
      !document.querySelector('meta[name=bule-service]') ||
      !['127.0.0.1', 'localhost'].includes(location.hostname)
    )
      return false
    clearTimeout(retry)
    const controller = new AbortController()
    stream = controller
    const limit = setTimeout(() => controller.abort(), 4500)
    try {
      const key = await fetch('./__bule-key', {
        headers: { 'X-Bule-Room': '2' },
        signal: controller.signal
      })
      if (!key.ok) throw Error()
      token = await key.text()
      let memory
      try {
        memory = JSON.parse(localStorage.getItem(memoryKey))
      } catch {}
      memory = mergeMemory(memory, localMemory())
      const { offlineAt, timerAt, layoutAt, baseTimer: original } = changes
      const join = await request(
        { op: 'join', room: data, memory, legacy, offlineAt, timerAt, layoutAt, baseTimer: original },
        controller.signal
      )
      if (!join.ok) throw Error()
      await join.json()
      const response = await request({ op: 'subscribe' }, controller.signal)
      if (!response.ok) throw Error()
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      async function read() {
        while (true) {
          const { done, value } = await reader.read()
          if (done) throw Error()
          const lines = (buffer + value).split('\n')
          buffer = lines.pop()
          for (const line of lines) {
            const state = JSON.parse(line)
            const first = !live
            live = true
            baseTimer = structuredClone(state.timer)
            if (first) {
              changes = {}
              legacy = false
              try {
                localStorage.removeItem(stampKey)
                localStorage.setItem('bule.synced.v1', '1')
              } catch {}
            }
            apply(state, first)
            remember()
          }
          if (live) return
        }
      }
      await read()
      ;(async () => {
        while (true) await read()
      })().catch(() => {
        live = false
        offline()
        retry = setTimeout(start, 2500)
      })
      return true
    } catch {
      live = false
      controller.abort()
      retry = setTimeout(start, 10000)
      return false
    } finally {
      clearTimeout(limit)
    }
  }
  return {
    start,
    command,
    changed,
    get live() {
      return live
    }
  }
}
