import { createServer } from 'node:net'
import { createInterface } from 'node:readline'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  unlinkSync,
  chmodSync,
  copyFileSync,
  statSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { initial, reduce, snapshot } from './engine.js'
import { endpoint, address, proof, dial } from './web.js'
import { mergeMemory, dateKey } from '../src/memory.js'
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
let s, lastDay, lastMemory, lastState, lastView, next, idle, webServer, url, opening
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
  s.memory = mergeMemory(old, s.memory)
  lastMemory = encode(old)
  lastState = encode(s)
  atomic(at('instance'), randomUUID())
}
function save(now) {
  const day = dateKey(now)
  if (lastDay !== day && existsSync(file)) {
    const copy = at('life.day-' + (Math.floor(Date.parse(day) / 86400000) % 7) + '.json')
    if (!existsSync(copy) || dateKey(statSync(copy).mtimeMs) !== day) atomic(copy, readFileSync(file))
  }
  lastDay = day
  lastState = encode(s)
  atomic(file, lastState)
  const m = encode(s.memory)
  if (lastMemory !== m) {
    atomic(memoryFile, m)
    lastMemory = m
  }
}
function send(socket, payload) {
  if (!socket.writable || socket.writableLength > 4000000) return socket.destroy()
  socket.write(payload)
}
function update(cmd = {}) {
  const now = Date.now()
  reduce(s, cmd, now)
  const changed = lastState !== encode(s)
  if (changed) {
    s.rev++
    save(now)
  }
  const minute = Math.floor(now / 60000)
  const refresh = cmd.op === 'refresh' && cmd.sustain == null
  if (changed || lastView !== minute || refresh || cmd.op === 'forecast') {
    lastView = minute
    const packets = {}
    for (const [client, web] of clients) {
      packets[web] ??= encode(snapshot(s, now, web))
      send(client, packets[web])
    }
  }
  clearTimeout(next)
  const wake = Math.min(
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
      send(socket, encode(snapshot(s, Date.now(), !!cmd.web)))
    } else if (!clients.has(socket)) socket.end(encode({ ok: true }))
  })
}
// Bind before touching the state. Only remove a refused socket left behind by a dead owner.
const server = createServer(client)
const listen = () =>
  new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(sock, ok)
  })
try {
  await listen()
} catch (e) {
  if (e.code !== 'EADDRINUSE') throw e
  try {
    ;(await dial(dir)).destroy()
    process.exit(0)
  } catch (err) {
    if (err.code !== 'ECONNREFUSED') throw err
    const pid = Number(readFileSync(at('owner'), 'utf8'))
    try {
      process.kill(pid, 0)
      process.exit(0)
    } catch (err) {
      if (err.code !== 'ESRCH') throw err
    }
    unlinkSync(sock)
    await listen()
  }
}
atomic(at('owner'), String(process.pid))
process.on('exit', () => {
  if (server.listening && existsSync(sock)) unlinkSync(sock)
})
load()
update()
retire()
