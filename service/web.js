import { connect } from 'node:net'
import { promisify } from 'node:util'
import { spawn, execFile } from 'node:child_process'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const address = (dir) => join(dir, 'life.sock')
export function proof(dir) {
  return createHash('sha256')
    .update(readFileSync(join(dir, 'instance')))
    .digest('hex')
}
export async function dial(dir, launch) {
  for (let i = 0; i <= 40; i++) {
    try {
      return await new Promise((ok, fail) => {
        const socket = connect(address(dir), () => ok(socket))
        socket.once('error', fail)
      })
    } catch (e) {
      if (!launch || !['ENOENT', 'ECONNREFUSED'].includes(e.code)) throw e
      if (!i) spawn(process.execPath, [launch, dir], { stdio: 'ignore', detached: true }).unref()
      await wait(75)
    }
  }
  throw Error('无法连接 BULE')
}
const webOps = new Set([
  'subscribe',
  'join',
  'visit',
  'act',
  'start',
  'pause',
  'resume',
  'stop',
  'settings',
  'layout',
  'refresh'
])
// Verify the TCP client belongs to this login before issuing a browser capability.
// Query only this loopback connection, once per stream, never on animation/timer ticks.
async function sameUser(socket) {
  if (process.platform !== 'darwin') return true
  try {
    const { stdout } = await promisify(execFile)(
      '/usr/sbin/lsof',
      ['-nP', '-a', '-u', String(process.getuid()), '-iTCP:' + socket.remotePort, '-Fn'],
      { timeout: 2500 }
    )
    return stdout
      .split('\n')
      .includes(
        'n' +
          socket.remoteAddress +
          ':' +
          socket.remotePort +
          '->' +
          socket.localAddress +
          ':' +
          socket.localPort
      )
  } catch {
    return false
  }
}
export function endpoint(dir, launch) {
  const token = randomUUID()
  return async (req, res, next) => {
    if (req.url !== '/__bule-key' && req.url !== '/__bule-life' && req.url !== '/__bule-room') return next()
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const h = req.headers
    if (
      !/^(127\.0\.0\.1|localhost):\d+$/.test(h.host) ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    )
      return res.writeHead(403).end()
    if (req.url === '/__bule-room') {
      try {
        return res.end(proof(dir))
      } catch {
        return res.writeHead(503).end()
      }
    }
    if (
      req.url === '/__bule-key' &&
      req.method === 'GET' &&
      h['sec-fetch-site'] === 'same-origin' &&
      h['x-bule-room'] === '2' &&
      (await sameUser(req.socket))
    )
      return res.end(token)
    if (
      req.method !== 'POST' ||
      h.origin !== 'http://' + h.host ||
      h['sec-fetch-site'] !== 'same-origin' ||
      h['x-bule-room'] !== token ||
      h['content-type'] !== 'application/json'
    )
      return res.writeHead(403).end()
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 4000000) return res.writeHead(413).end()
      }
      const cmd = JSON.parse(raw)
      if (!webOps.has(cmd.op)) return res.writeHead(400).end()
      const socket = await dial(dir, launch)
      if (res.destroyed) return socket.destroy()
      res.setHeader('Content-Type', 'application/x-ndjson')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      socket.on('error', () => res.destroy())
      res.on('close', () => socket.destroy())
      socket.pipe(res)
      const ua = h['user-agent'] || ''
      const browser = /Edg\//.test(ua)
        ? 'com.microsoft.edgemac'
        : /Chrome\//.test(ua)
          ? 'com.google.Chrome'
          : /Safari\//.test(ua)
            ? 'com.apple.Safari'
            : ''
      socket.write(JSON.stringify({ ...cmd, web: true, browser, origin: 'http://' + h.host + '/' }) + '\n')
    } catch {
      res.writeHead(503).end()
    }
  }
}
