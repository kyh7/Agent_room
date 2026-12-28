import { defineConfig } from 'vite'
import { readFileSync, rmSync, mkdtempSync } from 'node:fs'
import { endpoint } from './service/web.js'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { localMemory } from './local-memory.js'

export function companion(directory = resolve('.bule')) {
  const inject = (html) => html.replace('<head>', '<head><meta name="bule-service" content="2">')
  function install(server) {
    server.middlewares.use(endpoint(directory, resolve('service/server.js')))
  }
  return {
    name: 'bule-life',
    apply: 'serve',
    transformIndexHtml: inject,
    configureServer: install,
    configurePreviewServer(server) {
      install(server)
      server.middlewares.use((req, res, next) => {
        if (!['/', '/index.html'].includes(req.url.split('?')[0])) return next()
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(inject(readFileSync(resolve('dist/index.html'), 'utf8')))
      })
    }
  }
}
function legacyTest() {
  const dir = mkdtempSync(join(tmpdir(), 'bule-test-'))
  return {
    ...localMemory(dir),
    closeBundle() {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [mode === 'test' ? legacyTest() : companion()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.bule/**',
        '**/macos/.build/**',
        '**/BULE.app/**',
        '**/test-results/**'
      ]
    },
    watch: { ignored: ['**/.bule/**', '**/macos/.build/**', '**/BULE.app/**', '**/test-results/**'] }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core')) return 'three-core'
          if (id.includes('/three/')) return 'three-webgl'
        }
      }
    }
  }
}))
