// Only known, reproducible outputs. Never follow links or descend into save directories.
import { lstatSync, readdirSync, unlinkSync, rmdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const args = process.argv.slice(2)
if (args.some((arg) => !['--apply', '--stale'].includes(arg))) throw Error('支持 --apply 和 --stale')
const apply = args.includes('--apply')
const stale = args.includes('--stale')
const cutoff = stale ? Date.now() - 7 * 86400000 : Infinity
const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0'))
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })
function directory(path) {
  let prefix = ''
  return path.split('/').every((part) => {
    prefix = prefix ? prefix + '/' + part : part
    return part !== '.bule' && stat(prefix)?.isDirectory()
  })
}
const digest = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
let total = 0
function clean(root, accept, recursive = false) {
  if (!directory(root)) return
  let bytes = 0,
    count = 0
  function visit(dir) {
    for (const name of readdirSync(dir)) {
      if (name === '.bule') continue
      const path = dir + '/' + name
      const info = stat(path)
      if (recursive && info?.isDirectory()) {
        visit(path)
        if (apply && !readdirSync(path).length) rmdirSync(path)
      } else if (info?.isFile() && info.mtimeMs < cutoff && !tracked.has(path) && accept(name, path)) {
        bytes += info.blocks * 512
        count++
        if (apply) unlinkSync(path)
      }
    }
  }
  visit(root)
  if (count) console.log(root, count + ' 个文件', (bytes / 1048576).toFixed(2), 'MiB')
  total += bytes
}
const build = 'macos/.build'
const modules = (name) => /\.(pcm|swiftmodule|timestamp)$/.test(name)
clean('test-results/side-run/modules', modules, true)
clean(build + '/modules', modules, true)
// Report previous, non-identical builds for review. Never delete rollback copies automatically.
if (directory(build)) {
  for (const entry of readdirSync(build)) {
    if (!/^(?:build|reconnect)\.[a-zA-Z0-9]+$/.test(entry)) continue
    const path = build + '/' + entry + (entry.startsWith('build.') ? '/previous.app' : '/previous-bundle')
    if (directory(path)) console.warn('保留旧版本，请确认是否需要回滚', path)
  }
}
if (!stale) {
  const copy = build + '/BULE.app'
  if (directory(copy) && directory('BULE.app')) {
    // Do not remove even a partial copy if it contains different files.
    try {
      execFileSync('diff', ['-qr', '--no-dereference', 'BULE.app', copy], { stdio: 'pipe' })
      clean(copy, () => true, true)
      if (apply && !readdirSync(copy).length) rmdirSync(copy)
    } catch {
      console.warn('保留未确认完全相同的构建副本', copy)
    }
  }
  clean(build + '/BULE.iconset', (name) => /^icon_\d+x\d+(@2x)?\.png$/.test(name))
  clean(build, (name) => /^(artwork|BULE\.icns|test-usage|test-weather|check\.log)$/.test(name))
  clean(
    build + '/runtime',
    (name, path) =>
      name === 'node-v24.14.0-darwin-arm64.tar.gz' &&
      digest(path) === 'a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3'
  )
  clean(
    build + '/runtime/bin',
    (name, path) =>
      name === 'node' &&
      directory('BULE.app/Contents/Helpers') &&
      stat('BULE.app/Contents/Helpers/node')?.isFile() &&
      digest(path) === digest('BULE.app/Contents/Helpers/node')
  )
  clean('node_modules/.vite/deps', (name) =>
    /^(?:_metadata\.json|package\.json|(?:chunk-[\w-]+|lucide|three(?:_addons_\w+)?)\.js(?:\.map)?)$/.test(
      name
    )
  )
}
const shots = new Set(
  'calendar-mobile calendar celebrate-mobile celebrate christmas-visit cover day desk-reading desktop detail drink edit first-visit holiday journal lantern main mobile-edit mobile night reading-sheet reading sleep study-mobile study timer tucked-side tucked-top tucked turn-away weather-mobile weather native-icons native-panel native-preferences'.split(
    ' '
  )
)
const scenes = new Set(
  'bed celebrate custom-bed dusk film-cup film-desk film-glass film-read film-sofa film-tree film-watch focus fog gallery goodnight immersive lightning mobile morning moving-bed night noon panorama prefs rain show snow sound storm study-mobile study'.split(
    ' '
  )
)
clean(
  'test-results',
  (name) =>
    /^menu-(idle|auto)(-(bule|runner|kitten|usagi|hachi))?-\d{8}-\d{6}-\d+\.csv$/.test(name) ||
    /^(e2e|sync)-local\.log$/.test(name) ||
    /^native-(?:(clear|sky)-\d+(-b)?|weather-b?#\d+-(rain|snow|clear|fog|storm))\.png$/.test(name) ||
    (name.endsWith('.png') && shots.has(name.slice(0, -4)))
)
clean('test-results/scenes', (name) => name.endsWith('.png') && scenes.has(name.slice(0, -4)))
// local/gallery.html uses the remaining native and web screenshots.
clean('test-results/local', (name) =>
  /^(calendar|paired(-final)?|modes|scenes(-retry)?|sound-retry|unit)\.log$/.test(name)
)
console.log(apply ? '已清理' : '预览，未删除', (total / 1048576).toFixed(2), 'MiB')
