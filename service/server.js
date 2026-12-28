import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { createInterface } from 'node:readline'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  lstatSync,
  unlinkSync,
  chmodSync,
  copyFileSync,
  statSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { initial, reduce, snapshot } from './engine.js'
import { endpoint, address, proof, dial } from './web.js'
import { summary, dateKey } from '../src/memory.js'
import { checkpoint, migrate } from './persistence.js'
import { validTimer } from '../src/life.js'

process.umask(0o077)
const dir = resolve(process.argv[2])
mkdirSync(dir, { recursive: true, mode: 0o700 })
chmodSync(dir, 0o700)
const at = (name) => join(dir, name)
const sock = address(dir)
if (Buffer.byteLength(sock) > 102) throw Error('项目路径过长')
const file = at('life.json'),
  memoryFile = at('memories.json')
const atomic = (path, value) => {
  const tmp = path + '.' + process.pid + '.tmp'
  writeFileSync(tmp, value, { mode: 0o600, flush: true })
  renameSync(tmp, path)
}
const read = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null)
const encode = (v) => JSON.stringify(v) + '\n'
let s,
  lastDay,
  lastMemory,
  stats,
  memoryRev = 0,
  lastView,
  next,
  idle,
  webServer,
  url,
  opening
const pending = checkpoint(save)
const compact = new Set()
const clients = new Map(),
  pages = new Map()
function load() {
  const old = read(memoryFile)
  if (old && (!old.sessions || !old.visits)) throw Error('无法识别日历')
  if (old && !existsSync(at('memories.before-bule.json')))
    copyFileSync(memoryFile, at('memories.before-bule.json'))
  s = read(file) ?? initial(old, Date.now())
  if (
    s.version !== 1 ||
    !s.event ||
    !s.memory?.visits ||
    !Array.isArray(s.room?.items) ||
    !Array.isArray(s.room.journal) ||
    (s.room.timer && !validTimer(s.room.timer))
  )
    throw Error('无法识别生活存档')
  const original = encode(s)
  migrate(s, old)
  lastMemory = encode(old)
  stats = summary(s.memory)
  if (original !== encode(s) || !existsSync(file) || lastMemory !== encode(s.memory)) {
    s.rev++
    save(Date.now())
  }
  atomic(at('instance'), randomUUID())
}
function save(now) {
  const day = dateKey(now)
  if (lastDay !== day && existsSync(file)) {
    const copy = at('life.day-' + (Math.floor(Date.parse(day) / 86400000) % 7) + '.json')
    if (!existsSync(copy) || dateKey(statSync(copy).mtimeMs) !== day) atomic(copy, readFileSync(file))
  }
  lastDay = day
  atomic(file, encode(s))
  const m = encode(s.memory)
  if (lastMemory !== m) {
    atomic(memoryFile, m)
    lastMemory = m
    stats = summary(s.memory)
    memoryRev++
  }
}
function send(socket, payload) {
  if (!socket.writable || socket.writableLength > 4000000) return socket.destroy()
  socket.write(payload)
}
function packet(now, web, lean) {
  const view = snapshot(s, now, web, !lean, stats)
  if (web) {
    view.memoryRev = memoryRev
    view.pending = pending.due !== Infinity
  }
  return encode(view)
}
function update(cmd = {}) {
  const now = Date.now()
  pending.before(now)
  // Background ticks only advance the event, add a note or finish a timer.
  // Interactive changes (including offline merges) are always durable before the reply.
  const interactive = ![undefined, 'refresh', 'subscribe', 'forecast', 'flush'].includes(cmd.op)
  const before = interactive ? encode(s) : encode(s.event)
  const timer = s.room.timer
  reduce(s, cmd, now)
  const finished = timer && !s.room.timer
  const changed = finished || before !== (interactive ? encode(s) : encode(s.event))
  if (changed) {
    s.rev++
    pending.mark(now, interactive || finished)
  }
  if (cmd.op === 'flush' && !cmd.web) pending.flush(now)
  const minute = Math.floor(now / 60000)
  const refresh = cmd.op === 'refresh' && cmd.sustain == null
  if (changed || lastView !== minute || refresh || cmd.op === 'forecast') {
    lastView = minute
    const packets = {}
    for (const [client, web] of clients) {
      const lean = compact.has(client)
      const key = lean ? 'compact' : String(web)
      packets[key] ??= packet(now, web, lean)
      send(client, packets[key])
    }
  }
  clearTimeout(next)
  const wake = Math.min(
    pending.due,
    (minute + 1) * 60000,
    s.room.timer?.end || Infinity,
    s.event.until || Infinity,
    s.event.note || Infinity
  )
  next = setTimeout(update, Math.max(5, wake - now))
}
function retire() {
  clearTimeout(idle)
  if (!clients.size) idle = setTimeout(() => process.exit(0), 30000)
}
async function home(root, port) {
  if (url && webServer?.listening) return url
  const { createServer: http } = await import('node:http')
  const middleware = endpoint(dir)
  const types = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript',
    css: 'text/css',
    svg: 'image/svg+xml',
    woff2: 'font/woff2'
  }
  webServer = http((req, res) => {
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host))
      return res.writeHead(403).end()
    middleware(req, res, () => {
      let path = req.url.split('?')[0]
      if (path === '/') path = '/index.html'
      if (
        req.method !== 'GET' ||
        !/^\/(index\.html|moon\.svg|assets\/[\w.-]+\.(js|css|woff2|svg))$/.test(path)
      )
        return res.writeHead(404).end()
      try {
        const body = readFileSync(join(root, path))
        res.writeHead(200, {
          'Content-Type': types[path.split('.').at(-1)],
          'X-Frame-Options': 'DENY',
          'Content-Security-Policy':
            "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
          'Cache-Control': 'no-cache'
        })
        res.end(
          path === '/index.html'
            ? body.toString().replace('<head>', '<head><meta name="bule-service" content="2">')
            : body
        )
      } catch {
        res.writeHead(404).end()
      }
    })
  })
  const listen = () =>
    new Promise((ok, fail) => {
      webServer.once('error', fail)
      webServer.listen(port, '127.0.0.1', ok)
    })
  try {
    await listen()
    atomic(at('served'), '1')
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    const existing = await fetch('http://127.0.0.1:' + port + '/__bule-room', {
      redirect: 'error',
      signal: AbortSignal.timeout(1500)
    })
      .then((x) => x.text())
      .catch(() => '')
    if (existing !== proof(dir)) throw Error('端口被其他程序占用')
  }
  return (url = 'http://127.0.0.1:' + port + '/')
}
function client(socket) {
  socket.on('error', () => socket.destroy())
  socket.on('close', () => {
    const native = clients.get(socket) === false
    clients.delete(socket)
    compact.delete(socket)
    if (native || !clients.size) pending.flush(Date.now())
    if (native && ![...clients.values()].includes(false) && s.room.settings.weather === 'local')
      update({ op: 'forecast', issue: 'disconnected' })
    pages.delete(socket)
    retire()
  })
  const lines = createInterface({ input: socket })
  // readline forwards late socket errors even when the socket has its own listener.
  lines.on('error', () => socket.destroy())
  lines.on('line', (line) => {
    let cmd
    try {
      cmd = JSON.parse(line)
    } catch {
      return socket.destroy()
    }
    if (cmd.op === 'journal' && clients.get(socket) === false) {
      if (cmd.visible) {
        compact.delete(socket)
        send(socket, packet(Date.now(), false, false))
      } else compact.add(socket)
      return
    }
    if (cmd.op === 'home' && !cmd.web) {
      const tabs = [...pages.values()]
      const existing = tabs.find(
        (t) => t.browser === 'com.apple.Safari' || t.browser === 'com.google.Chrome'
      )
      opening ??= (existing ? Promise.resolve(existing.origin) : home(cmd.root, cmd.port)).finally(
        () => (opening = null)
      )
      opening.then(
        (url) => socket.write(encode({ url, browsers: tabs.map((t) => t.browser) })),
        () => socket.write(encode({ error: '小屋端口被占用，请检查本地服务。' }))
      )
      return
    }
    if (cmd.op === 'subscribe' && !cmd.web && cmd.root && existsSync(at('served'))) {
      opening ??= home(cmd.root, cmd.port).finally(() => (opening = null))
      opening.catch(() => {})
    }
    update(cmd)
    if (cmd.op === 'subscribe') {
      clearTimeout(idle)
      clients.set(socket, !!cmd.web)
      if (cmd.web) pages.set(socket, { browser: cmd.browser, origin: cmd.origin })
      if (!cmd.web && cmd.compact) compact.add(socket)
      send(socket, packet(Date.now(), !!cmd.web, compact.has(socket)))
    } else if (!clients.has(socket)) socket.end(encode({ ok: true }))
  })
}
// The recorded PID can belong to an unrelated process after a reboot.
// Only reclaim the same private socket after two refusals, allowing for bind → listen.
const server = createServer(client)
const socketInfo = () => lstatSync(sock, { bigint: true, throwIfNoEntry: false })
function sameSocket(previous) {
  const current = socketInfo()
  return (
    current?.isSocket() &&
    current.dev === previous.dev &&
    current.ino === previous.ino &&
    current.birthtimeNs === previous.birthtimeNs
  )
}
async function refused() {
  try {
    const peer = await dial(dir)
    peer.destroy()
    return false
  } catch (err) {
    if (err.code !== 'ECONNREFUSED') throw err
    return true
  }
}
async function reclaim() {
  const old = socketInfo()
  if (!old) return
  if (!old.isSocket() || old.uid !== BigInt(process.getuid())) throw Error('小屋连接路径被占用')
  if (!(await refused())) process.exit(0)
  await wait(100)
  if (!(await refused())) process.exit(0)
  if (sameSocket(old)) unlinkSync(sock)
}
for (;;) {
  try {
    server.listen(sock)
    await once(server, 'listening')
    break
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    try {
      await reclaim()
    } catch (err) {
      // Another launcher may already have removed the stale socket.
      if (err.code !== 'ENOENT') throw err
    }
  }
}
const owned = socketInfo()
atomic(at('owner'), String(process.pid))
process.on('exit', () => {
  if (server.listening && sameSocket(owned)) unlinkSync(sock)
})
load()
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(signal, () => process.exit(0))
process.prependListener('exit', () => pending.flush(Date.now()))
update()
retire()
