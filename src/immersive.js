import {
  createElement,
  Lock,
  LockOpen,
  Timer,
  Pause,
  Play,
  Coffee,
  Clock,
  VolumeX,
  Volume2,
  Maximize,
  Minimize,
  X
} from 'lucide'
import { shots } from './director.js'
import { climate, remaining, clockText } from './life.js'
import { preferences, settings, modes, options, clockLines } from './preferences.js'
import './immersive.css'

const icon = (i) => createElement(i, { width: 18, height: 18, 'stroke-width': 1.8 }).outerHTML
const button = (k, label, i) =>
  `<button data-control="${k}" aria-label="${label}" title="${label}">${icon(i)}</button>`
export function immersive(data, v, memories, hooks) {
  const { prefs, set } = preferences()
  const root = document.createElement('section')
  root.id = 'immersive'
  root.innerHTML = `<div id="minimal"><div id="dial"></div><div id="leftTime"></div></div>
 <div id="filmTools"></div><div id="floating">
 <select aria-label="沉浸模式">${options(modes, prefs.mode)}</select>
 ${button('clock', '时钟', Clock)}${button('audio', '声音', Volume2)}
 ${button('full', '浏览器全屏', Maximize)}${button('exit', '退出沉浸模式', X)}</div>
 <div id="fade"></div>`
  document.body.append(root)
  const find = (s) => root.querySelector(s)
  const menu = find('select'),
    dock = find('#floating'),
    dial = find('#dial'),
    countdown = find('#leftTime'),
    clock = find('#minimal')
  const tools = find('#filmTools'),
    curtain = find('#fade')
  let lastHold = 0,
    started = false,
    toolKey,
    chosen,
    finished = false,
    lastTimer,
    fade = 0,
    lastCorner = 0
  function toolbar() {
    const timer = data.timer
    const d = v.director
    if (!d) return
    const key = [mode, d.shot, d.locked, timer?.kind, !!timer?.paused, finished].join()
    if (key === toolKey) return
    toolKey = key
    if (mode === 'cinema')
      tools.innerHTML = `<select aria-label="镜头">${options(shots, d.shot)}</select>${button('lock', d.locked ? '解锁镜头' : '锁定镜头', d.locked ? Lock : LockOpen)}`
    else if (mode === 'study' || timer || finished)
      tools.innerHTML = timer
        ? button('pause', timer.paused ? '继续' : '暂停', timer.paused ? Play : Pause)
        : `<select aria-label="专注分钟">${options({ 15: '15 分钟', 25: '25 分钟', 45: '45 分钟', 60: '60 分钟' }, 25)}</select>${button('start', '开始专注', Timer)}` +
          (finished ? button('break', '休息 5 分钟', Coffee) : '')
    else tools.innerHTML = ''
  }
  tools.onchange = (e) => {
    if (mode === 'cinema') {
      v.director.select(e.target.value)
      toolbar()
    }
  }
  tools.onclick = (e) => {
    const k = e.target.closest('button')?.dataset.control
    if (k === 'lock') v.director.lock()
    if (k === 'pause') hooks.control('pause')
    if (k === 'start' || k === 'break') {
      finished = false
      hooks.start(
        k === 'start' ? 'focus' : 'break',
        k === 'start' ? Number(tools.querySelector('select').value) : 5
      )
    }
    toolbar()
  }
  function release(next) {
    if (!data.timer && started && next !== mode) {
      if (mode === 'night' && v.bule.intent === 'sleep') v.bule.act('wake')
      if (mode === 'study' && ['read', 'study'].includes(v.bule.intent)) v.bule.act('idle')
    }
    started = false
  }
  function wakeBule() {
    started = false
    v.bule.act('wake')
    if (mode === 'night') enter('room')
  }
  let mode = '',
    last = Date.now(),
    owned = false,
    wake,
    requesting = false,
    entered,
    corner,
    lines = '',
    wakeFailed = false
  function controls() {
    menu.value = mode
    const full = !!document.fullscreenElement
    const b = find('[data-control=full]')
    b.innerHTML = icon(full ? Minimize : Maximize)
    b.title = full ? '退出全屏' : '浏览器全屏'
    b.hidden = !document.fullscreenEnabled
    find('[data-control=clock]').setAttribute('aria-pressed', prefs.clock)
    find('[data-control=audio]').innerHTML = icon(hooks.audible() ? Volume2 : VolumeX)
  }
  async function keepAwake() {
    if (!mode || !prefs.awake || document.hidden) {
      wake?.release().catch(() => {})
      wake = null
    } else if (navigator.wakeLock && !wake && !requesting && !wakeFailed) {
      requesting = true
      try {
        const lock = await navigator.wakeLock.request('screen')
        lock.addEventListener('release', () => {
          if (wake === lock) wake = null
        })
        wake = lock
        if (!mode || document.hidden) keepAwake()
      } catch {
        wakeFailed = true
      } finally {
        requesting = false
      }
    }
  }
  async function fullscreen() {
    if (!document.fullscreenEnabled || document.fullscreenElement) return
    try {
      await document.documentElement.requestFullscreen()
      owned = true
      if (!mode) await document.exitFullscreen()
    } catch {
      owned = false
    }
  }
  function enter(next = prefs.mode, auto = false) {
    if (!mode && !hooks.ready()) return
    if (!mode) document.activeElement?.blur()
    if (!mode && prefs.fullscreen && !auto) fullscreen()
    if (next === 'night' && data.timer) next = 'study'
    release(next)
    mode = next
    if (mode === 'night' || mode === 'study') {
      if (!data.timer && (!finished || mode === 'night')) {
        const action = mode === 'night' ? 'sleep' : 'study'
        started = v.bule.intent !== action
        if (started) v.bule.act(action)
      }
    }
    chosen = ''
    lastTimer = data.timer
    entered = last = Date.now()
    document.body.classList.add('immersed')
    document.querySelector('#ui').inert = true
    document.body.classList.toggle('quiet', !prefs.bubbles)
    root.classList.remove('inactive')
    v.present(mode, prefs)
    refresh()
    controls()
    wakeFailed = false
    keepAwake()
  }
  function exit() {
    if (!mode) return
    release('')
    finished = false
    mode = ''
    fade = 0
    curtain.style.opacity = 0
    v.setFaded(false)
    hooks.fade?.(null, 0)
    last = Date.now()
    document.body.classList.remove('immersed', 'quiet', 'noCursor')
    document.querySelector('#ui').inert = false
    root.classList.remove('inactive')
    if (owned && document.fullscreenElement) document.exitFullscreen().catch(() => {})
    owned = false
    keepAwake()
    v.present(null)
    document.activeElement?.blur()
    hooks.onExit()
    schedule()
  }
  let wakeTimer
  function schedule() {
    clearTimeout(wakeTimer)
    if (!mode && (!prefs.idle || document.hidden)) return
    if (document.hidden && !['night', 'study'].includes(mode)) return
    // Keep leases alive without redrawing the clock behind a fully opaque curtain.
    const delay =
      fade === 1 || (document.hidden && mode === 'study')
        ? 14000
        : fade > 0
          ? 300
          : mode && Date.now() - last < 5000
            ? Math.min(1000, Math.max(20, last + 5000 - Date.now()))
            : 1000
    wakeTimer = setTimeout(refresh, delay)
  }
  function refresh() {
    update()
    schedule()
  }
  function update() {
    const now = Date.now()
    if (!mode) {
      if (!document.hidden && prefs.idle && now - last >= prefs.idle * 60000) enter(prefs.mode, true)
      return
    }
    if (mode === 'night' && (data.timer || (v.bule.state === 'wake' && now - entered > 2500)))
      return enter(data.timer ? 'study' : 'room')
    if (lastTimer && !data.timer) {
      finished = lastTimer.kind === 'focus' && !!memories.memory.sessions[lastTimer.end]
      if (mode === 'study' && lastTimer.kind === 'break') {
        started = true
        v.bule.act('study')
      }
    }
    lastTimer = data.timer
    if (!data.timer && (mode === 'night' || mode === 'study') && now - lastHold > 14000) {
      lastHold = now
      hooks.sustain()
    }
    const oldFade = fade
    fade =
      mode === 'night' && prefs.fade
        ? Math.min(1, Math.max(0, (now - entered - prefs.fade * 60000) / 45000))
        : 0
    if (oldFade !== fade) {
      curtain.style.opacity = fade
      v.setFaded(fade === 1)
    }
    hooks.fade?.(mode === 'night' ? prefs : null, fade)
    if (document.hidden || fade === 1) return
    toolbar()
    const idle = now - last >= 5000
    menu.querySelector('[value=night]').disabled = !!data.timer
    root.classList.toggle('inactive', idle)
    document.body.classList.toggle('noCursor', idle && prefs.hideCursor)
    const sky = climate(data.settings)
    const fullButton = find('[data-control=full]')
    fullButton.setAttribute('aria-label', fullButton.title)
    dial.hidden = !prefs.clock
    if (prefs.clock) {
      const text = clockLines(prefs, sky, memories.memory)
      if (lines !== String(text)) {
        lines = String(text)
        dial.replaceChildren(
          ...text.map((s, i) => {
            const el = document.createElement(i ? 'div' : 'time')
            el.textContent = s
            return el
          })
        )
      }
    }
    countdown.hidden = !data.timer || !prefs.countdown
    if (!countdown.hidden)
      countdown.textContent =
        (data.timer.paused ? '暂停' : data.timer.kind === 'focus' ? '专注' : '休息') +
        '  ' +
        clockText(Math.ceil(remaining(data.timer) / 1000))
    clock.style.setProperty('--size', prefs.size)
    clock.style.opacity = prefs.opacity
    clock.classList.toggle('day', mode !== 'night' && sky.phase === 'day')
    if (prefs.position !== 'auto') corner = prefs.position
    else if (innerWidth < 620 && innerHeight > innerWidth * 1.35 && mode === 'study') corner = 'tr'
    else if (!corner || now - entered < 650 || now - lastCorner > 12000 || chosen !== v.director.shot) {
      chosen = v.director.shot
      lastCorner = now
      corner = v.freeCorner(clock.offsetWidth, clock.offsetHeight)
    }
    if (clock.dataset.corner !== corner) clock.dataset.corner = corner
    clock.style.transform = prefs.shift
      ? 'translate(' +
        Math.round(Math.sin(now / 89000) * 7) +
        'px,' +
        Math.round(Math.cos(now / 107000) * 5) +
        'px)'
      : ''
  }
  function activity() {
    last = Date.now()
    v.activity()
    if (mode) {
      root.classList.remove('inactive')
      if (fade > 0) {
        entered = last
        refresh()
      }
      document.body.classList.remove('noCursor')
    }
  }
  dock.addEventListener('click', (ev) => {
    const k = ev.target.closest('button')?.dataset.control
    if (k === 'exit') return exit()
    if (k === 'clock') set('clock', !prefs.clock)
    if (k === 'audio') hooks.audio()
    if (k === 'full') {
      if (document.fullscreenElement) {
        owned = false
        document.exitFullscreen().catch(() => {})
      } else fullscreen()
    }
    controls()
    refresh()
  })
  menu.onchange = () => {
    enter(menu.value)
    menu.blur()
  }
  for (const event of ['pointermove', 'pointerdown', 'wheel', 'keydown'])
    window.addEventListener(event, activity, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    refresh()
    wakeFailed = false
    keepAwake()
  })
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && owned) return exit()
    controls()
  })
  window.addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      (e.key !== 'Escape' && e.target.matches('input,textarea,select,[contenteditable]'))
    )
      return
    if (e.code === 'KeyF' || (mode && e.key === 'Escape')) {
      e.preventDefault()
      if (mode) exit()
      else enter()
    }
  })
  schedule()
  return {
    refresh,
    enter,
    exit,
    wake: wakeBule,
    settings: () => settings(prefs),
    prefs,
    set(key, value) {
      set(key, value)
      refresh()
    },
    get mode() {
      return mode
    }
  }
}
