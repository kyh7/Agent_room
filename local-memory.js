import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mergeMemory, visit } from './src/memory.js'

// Only the local Vite server owns the file. No caller-supplied path or general file API.
export function localMemory(directory) {
  const file = join(directory, 'memories.json')
  function install(server) {
    server.middlewares.use('/__bule-memory', async (req, res) => {
      const host = req.headers.host
      res.setHeader('Cache-Control', 'no-store')
      const origin = 'http://' + host
      if (
        req.method !== 'POST' ||
        !/^127\.0\.0\.1:\d+$|^localhost:\d+$/.test(host) ||
        req.headers.origin !== origin ||
        req.headers['x-bule-room'] !== '1' ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
      ) {
        res.writeHead(403).end()
        return
      }
      try {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 4000000) {
            res.writeHead(413).end()
            return
          }
        }
        const request = JSON.parse(body)
        const stored = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
        const memory = mergeMemory(stored, request.memory)
        const arrival =
          Number.isSafeInteger(request.arrival) && request.arrival > 0
            ? visit(memory, request.arrival, request.context)
            : null
        if (JSON.stringify(stored) !== JSON.stringify(memory)) {
          mkdirSync(directory, { recursive: true, mode: 0o700 })
          const temp = file + '.' + process.pid + '.tmp'
          writeFileSync(temp, JSON.stringify(memory, null, 2) + '\n', { mode: 0o600 })
          renameSync(temp, file)
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ memory, arrival }))
      } catch {
        res.writeHead(500).end()
      }
    })
  }
  return { name: 'bule-local-memory', configureServer: install, configurePreviewServer: install }
}
