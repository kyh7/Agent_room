import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

test('清理仅删除白名单产物，跳过源码、存档、跟踪文件、链接和内容不同的 App', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'bule-clean-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const path = (name) => join(cwd, name)
  const write = (name, value = name) => {
    mkdirSync(dirname(path(name)), { recursive: true })
    writeFileSync(path(name), value)
  }
  const run = (...args) => execFileSync(process.execPath, ['scripts/clean.js', ...args], { cwd })
  write('package.json', '{"type":"module"}')
  mkdirSync(path('scripts'))
  copyFileSync(new URL('../scripts/clean.js', import.meta.url), path('scripts/clean.js'))
  const keep = [
    'macos/.build/example/main.swift',
    'macos/.build/modules/custom.swift',
    'macos/.build/modules/.bule/other.pcm',
    'test-results/custom.png',
    'test-results/side-run/main.swift',
    'test-results/side-run/modules/keep.py',
    'test-results/side-run/modules/.bule/real.pcm',
    'macos/.build/reconnect.abc123/previous-bundle/Contents/Helpers/node',
    'test-results/edit.py',
    'test-results/local/gallery.html',
    'test-results/.bule/life.json',
    '.bule/life.json',
    '.bule/bed.png',
    'test-results/calendar.png',
    'BULE.app/Contents/MacOS/BULE',
    'macos/.build/BULE.app/Contents/MacOS/BULE'
  ]
  for (const name of keep) write(name)
  execFileSync('git', ['init', '-q'], { cwd })
  execFileSync('git', ['add', '-f', 'test-results/calendar.png'], { cwd })
  symlinkSync(path('.bule'), path('test-results/scenes'))
  symlinkSync(path('.bule/life.json'), path('test-results/night.png'))
  write('macos/.build/modules/sub/cache.pcm')
  const cache = 'test-results/side-run/modules/arch/cache.pcm'
  write(cache)
  utimesSync(path(cache), 1, 1)
  write('test-results/side-run/modules/AppKit.swiftmodule')
  write('test-results/day.png')
  write('test-results/sync-local.log')
  utimesSync(path('test-results/sync-local.log'), 1, 1)
  run()
  assert.ok(existsSync(path('test-results/sync-local.log')))
  run('--apply', '--stale')
  assert.ok(!existsSync(path('test-results/sync-local.log')))
  assert.ok(!existsSync(path(cache)))
  assert.ok(existsSync(path('test-results/side-run/modules/AppKit.swiftmodule')))
  assert.ok(existsSync(path('test-results/day.png')))
  run('--apply')
  assert.ok(!existsSync(path('test-results/side-run/modules/AppKit.swiftmodule')))
  assert.ok(!existsSync(path('test-results/day.png')))
  assert.ok(!existsSync(path('macos/.build/modules/sub/cache.pcm')))
  for (const name of keep) assert.equal(readFileSync(path(name), 'utf8'), name)
  write('macos/.build/BULE.app/Contents/MacOS/BULE', 'BULE.app/Contents/MacOS/BULE')
  run('--apply')
  assert.ok(!existsSync(path('macos/.build/BULE.app')))
  assert.ok(existsSync(path('BULE.app/Contents/MacOS/BULE')))
})
