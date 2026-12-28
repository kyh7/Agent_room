import './style.css'
import { immersive } from './immersive.js'
import { connection, backup } from './connection.js'
import { keepsake } from './keepsake.js'
import { setReport } from './daylight.js'
import { dateKey } from './memory.js'
import { calendar, shiftMonth } from './calendar.js'
import { catalog, defaults, restore, storageKey, clamp, W, D } from './layout.js'
import { view } from './view.js'
import { editor, toggleHoliday } from './editor.js'
import { init, $, heading, popup, settingsPanel, showSession, updateSession, showSky } from './ui.js'
import { climate, newTimer, remaining, togglePause, record } from './life.js'
import { weatherLine } from './habits.js'
import { audio } from './audio.js'

init()
const canvas = $('#room'),
  popover = $('#popover'),
  dialog = $('dialog'),
  bubble = $('#bubble'),
  snooze = $('#snooze')
const canMigrate = backup()
let stored = true,
  data,
  legacyJournal
try {
  const raw = localStorage.getItem(storageKey)
  data = restore(raw)
  legacyJournal = JSON.parse(raw)?.journal
} catch {
  data = defaults()
  stored = false
}
let noticeTimer,
  bubbleTimer,
  panel = '',
  saveTimer,
  saySeed = 0
const sayAction = (name, ms = 2000) => {
  const line = weatherLine(name, climate(data.settings), { seed: ++saySeed })
  if (line) say(line, false, ms)
}
function notify(text) {
  const el = $('#notice')
  el.textContent = text
  el.classList.add('show')
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => el.classList.remove('show'), 2100)
}
function say(text, heart = false, ms = 2000) {
  clearTimeout(bubbleTimer)
  bubble.hidden = false
  bubble.textContent = text
  bubble.className = heart ? 'heart' : ''
  bubbleTimer = setTimeout(() => (bubble.hidden = true), ms)
}
let booting = true
let applying = false,
  current,
  rendered,
  lastGreeting,
  arrivedDay
const sync = connection(
  data,
  receive,
  () => {
    current = null
    arrivedDay = ''
    if (data.timer) sit()
    else v.bule.reconcile()
    notify('正在使用浏览器存档，稍后自动重连')
  },
  () => memories.memory
)
const command = sync.command
let routineSave
function saveRoutine() {
  routineSave ??= setTimeout(save, 300000)
}
function save() {
  clearTimeout(routineSave)
  routineSave = undefined
  if (!applying) sync.changed()
  if (!canMigrate) return
  clearTimeout(saveTimer)
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...data, camera: v.savedCamera }))
    stored = true
  } catch {
    if (stored) notify('当前浏览器无法保存布局')
    stored = false
  }
}
function refreshSoundPanel() {
  if (panel !== 'sound') return
  const open = Array.from(dialog.querySelectorAll('details'), (el) => el.open)
  const top = dialog.scrollTop
  openPanel('sound')
  dialog.querySelectorAll('details').forEach((el, i) => {
    if (open[i] !== undefined) el.open = open[i]
  })
  dialog.scrollTop = top
}
const sound = audio(data, () => {
  syncButtons()
  refreshSoundPanel()
})
window.buleAudio = sound.local
function log(text, at, auto = false) {
  if (sync.live) return
  record(data, text, at, auto)
  if (auto) saveRoutine()
  else save()
}
const v = view(data, {
  log,
  sound: sound.sound,
  say,
  shared: () => sync.live,
  hold: (state) =>
    !data.timer &&
    ((display.mode === 'night' && state === 'sleep') ||
      (display.mode === 'study' && ['study', 'read'].includes(state))),
  command,
  sky(sky) {
    showSky(sky, data.settings.fixedMinute >= 0)
    sound.update()
  },
  save,
  saveRoutine,
  status(name) {
    $('#mood').textContent = name
  },
  particles() {
    say('♥', true)
  },
  frame(position, pixel) {
    const hide = v.bule.state !== 'sleep' || (!bubble.hidden && !document.body.classList.contains('quiet'))
    if (hide !== snooze.hidden) snooze.hidden = hide
    if (hide && bubble.hidden) return
    const p = v.screen(position)
    if (!snooze.hidden) {
      snooze.style.left = p.x + pixel * 0.42 + 'px'
      snooze.style.top = p.y - pixel * 0.68 + 'px'
    }
    if (!bubble.hidden) {
      const margin = bubble.offsetWidth / 2 + 9
      bubble.style.left = clamp(p.x, margin, innerWidth - margin) + 'px'
      bubble.style.top = Math.max(61, p.y - pixel * 1.22) + 'px'
    }
  }
})
const e = editor(data, v, save, notify)
let selectedDay = dateKey(),
  pendingGreeting
const memories = keepsake(
  legacyJournal ?? data.journal,
  (entry) => {
    pendingGreeting = entry
    greet()
  },
  () => {
    if (panel === 'calendar') openPanel('calendar')
  },
  canMigrate,
  () => ({ sky: climate(data.settings), items: data.items, lights: data.settings.lights })
)
legacyJournal = undefined
let deferredPanel
const display = immersive(data, v, memories, {
  ready: () => !v.editing && !panel && !booting && !drag,
  sustain: () => {
    if (current && current.event.until < Date.now() + 36000)
      command({ op: 'refresh', sustain: current.event.id })
  },
  control: action,
  start: startSession,
  onExit: () => {
    if (deferredPanel) {
      openPanel(deferredPanel)
      deferredPanel = null
    }
  },
  audible: sound.audible,
  audio() {
    sound.toggle()
    syncButtons()
    save()
  },
  fade: sound.sleep
})
function arrive() {
  if (booting && !sync.live) return
  if (!sync.live) return memories.arrive()
  if (!document.hidden && arrivedDay !== dateKey()) {
    arrivedDay = dateKey()
    command({ op: 'visit' })
  }
}
function follow(first = false) {
  if (!current || v.editing) return
  const { event } = current
  if (rendered === event.id && !first) return
  rendered = event.id
  v.bule.follow(event, first)
  if (event.completed) {
    if (event.completed === 'focus') {
      dialog.classList.add('complete')
      sayAction('celebrate', 3200)
    }
    openPanel(event.completed === 'focus' ? 'complete' : 'rested')
  }
}
function receive(state, first) {
  applying = true
  try {
    const old = current
    current = state
    const changed = first || state.rev !== old?.rev
    const calendarChanged = first || state.memoryRev == null || state.memoryRev !== old?.memoryRev
    if (changed) data.journal = state.journal
    if (changed && calendarChanged) memories.accept(state.memory)
    const layoutChanged = state.layoutChanged !== old?.layoutChanged
    if (
      layoutChanged &&
      !v.editing &&
      state.layoutChanged &&
      JSON.stringify([data.items, data.stowed]) !==
        JSON.stringify([state.layout.items, state.layout.stowed])
    ) {
      data.items = state.layout.items
      data.stowed = state.layout.stowed
      v.sync()
      v.bule.reconcile()
      rendered = null
    }
    Object.assign(data.settings, state.settings)
    setReport(data.settings, state.report)
    v.environment()
    if (
      v.bule.state === state.event.action &&
      ['idle', 'watch', 'water', 'rest', 'drink'].includes(state.event.action)
    )
      $('#mood').textContent = state.label
    // A page closed at the deadline can miss the short celebration. Show its
    // completion dialog once, without settling or animating the session again.
    const missed =
      first &&
      !state.timer &&
      !state.event.completed &&
      data.timer?.kind === 'focus' &&
      state.memory.sessions[data.timer.end] === data.timer.minutes
    const t = state.timer
    if (first || JSON.stringify(t) !== JSON.stringify(data.timer)) {
      if (t && v.editing) e.mode(false)
      if (t && panel) close()
      data.timer = t
      showSession(t)
      if (t?.kind === 'focus') {
        if (!old?.timer && !display.mode) v.frameDesk(true)
        sayAction(t.paused ? 'pause' : 'focus')
      } else if (!state.event.completed) v.frameDesk(false)
      checkTimer()
    }
    follow(first)
    if (missed && !panel && !v.editing) {
      dialog.classList.add('complete')
      openPanel('complete')
    }
    if (state.greeting && lastGreeting !== state.greeting.at) {
      lastGreeting = state.greeting.at
      pendingGreeting = state.greeting
    }
    if (
      panel === 'weather' ||
      (panel === 'journal' && changed) ||
      (panel === 'calendar' && (calendarChanged || old?.day !== state.day))
    )
      openPanel(panel)
    if (changed) {
      if (state.pending && !calendarChanged) saveRoutine()
      else save()
    }
    if (display.mode) display.refresh()
    if (first) {
      arrivedDay = ''
      arrive()
    }
    greet()
  } finally {
    applying = false
  }
}
let greetingWake
function greet() {
  clearTimeout(greetingWake)
  if (!pendingGreeting || document.hidden) return
  if (display.mode || v.editing || panel || data.timer || v.bule.state === 'celebrate') {
    greetingWake = setTimeout(greet, 1000)
    return
  }
  const entry = pendingGreeting
  pendingGreeting = null
  if (dateKey(entry.at) !== dateKey()) return
  if (!sync.live) v.bule.act(entry.action)
  say(entry.message, false, 6100)
  log('BULE 说「' + entry.message + '」', entry.at)
}
const actionButton = (id) => document.querySelector('#ui [data-action="' + id + '"]')
function syncButtons() {
  for (const key of ['lights', 'music']) actionButton(key).setAttribute('aria-pressed', data.settings[key])
  for (const b of document.querySelectorAll('nav button,#top button'))
    b.classList.toggle('active', panel === b.dataset.action)
}
function close() {
  if (panel === 'complete') {
    dialog.classList.remove('complete')
    bubble.hidden = true
    v.frameDesk(false)
  }
  panel = ''
  popover.hidden = true
  if (dialog.open) dialog.close()
  syncButtons()
}
function openPanel(id) {
  if (display.mode && ['complete', 'rested'].includes(id)) {
    deferredPanel = id
    return
  }
  panel = id
  const modal = !['play', 'holiday'].includes(id)
  if (modal) {
    popover.hidden = true
    dialog.classList.toggle('calendar', id === 'calendar')
    dialog.innerHTML =
      id === 'sound'
        ? heading('声音混音') + sound.panel()
        : id === 'immersion'
          ? heading('沉浸模式') + display.settings()
          : id === 'calendar'
            ? calendar(memories, selectedDay, heading)
            : id === 'settings'
              ? settingsPanel(data.settings, stored)
              : popup(id, data)
    if (!dialog.open) dialog.showModal()
  } else {
    popover.innerHTML = popup(id, data)
    popover.hidden = false
  }
  syncButtons()
}
function refreshEnvironment() {
  v.environment()
  save()
  if (panel) openPanel(panel)
}
function startSession(kind, minutes) {
  deferredPanel = null
  dialog.classList.remove('complete')
  close()
  if (sync.live) return command({ op: 'start', kind, minutes })
  data.timer = newTimer(kind, minutes)
  log(kind === 'focus' ? '开始专注 · ' + minutes + ' 分钟' : '开始休息 · 5 分钟')
  sit()
}
function sit() {
  const t = data.timer
  showSession(t)
  if (!remaining(t)) return checkTimer()
  if (t.kind === 'focus') {
    if (!v.bule.studyPlace) notify('书桌前放一把软垫椅，BULE 就能坐下')
    if (!display.mode) v.frameDesk(true)
    v.bule.act(t.paused ? 'pause' : 'focus')
    sayAction(t.paused ? 'pause' : 'focus')
  } else
    v.bule.act(
      'rest',
      data.items.find((i) => i.type === 'sofa')
    )
  checkTimer()
}
function finishSession(done) {
  const t = data.timer
  const study = t.kind === 'focus'
  const celebrate = done && study
  if (!celebrate) v.frameDesk(false)
  data.timer = null
  showSession(null)
  const seconds = Math.max(0, Math.round((t.minutes * 60000 - remaining(t)) / 1000))
  const duration = seconds < 60 ? seconds + ' 秒' : Math.floor(seconds / 60) + ' 分钟'
  log(
    (done ? '完成' : '提前结束') + (study ? '专注' : '休息') + ' · ' + duration,
    done ? t.end : Date.now()
  )
  if (celebrate) {
    memories.focus(t)
    dialog.classList.add('complete')
    v.bule.act('celebrate')
    sayAction('celebrate', 3200)
  } else v.bule.act('stretch')
  if (done) openPanel(study ? 'complete' : 'rested')
}
let timerWake
function checkTimer() {
  clearTimeout(timerWake)
  if (!data.timer) return
  const left = remaining(data.timer)
  if (!left && !sync.live) return finishSession(true)
  if (!document.hidden) updateSession(left, data.timer.minutes * 60000)
  if (!left || data.timer.paused || (document.hidden && sync.live)) return
  timerWake = setTimeout(checkTimer, document.hidden ? left : ((left - 1) % 1000) + 1)
}
function toggle(key) {
  data.settings[key] = !data.settings[key]
  if (key === 'music') {
    if (data.settings.music) sound.enable('music')
    sound.mix.preset = 'custom'
    sound.persist()
    sound.update()
  }
  if (key === 'lights') {
    data.settings.smartLights = false
    v.lights()
  }
  if (key === 'smartLights' && data.settings.smartLights) data.settings.lights = true
  if (key === 'eco') v.quality()
  if (!sync.live && key === 'auto' && !data.settings.auto) v.bule.reconcile()
  if (panel) openPanel(panel)
  syncButtons()
  save()
}
function action(id, key) {
  if (id === 'immerse') return display.enter()
  if (id === 'sound' || id === 'effects') return openPanel(id)
  if (id === 'immersion') return openPanel(id)
  if (id === 'calendar' || id === 'day' || id === 'month') {
    selectedDay = id === 'calendar' ? dateKey() : id === 'day' ? key : shiftMonth(selectedDay, Number(key))
    openPanel('calendar')
    if (id === 'calendar' && !sync.live) memories.refresh()
    return
  }
  if (id === 'perform') {
    close()
    bubble.hidden = true
    v.bule.act(key)
    return
  }
  if (
    id !== 'close' &&
    ['happy', 'sleep', 'rest', 'call', 'wake', 'drink', 'watch', 'read', 'focus'].includes(id)
  )
    bubble.hidden = true
  if (['sky', 'moment', 'ambience', 'live', 'snow'].includes(id)) {
    const s = data.settings
    if (id === 'sky') s.weather = key
    if (id === 'moment') s.fixedMinute = Number(key)
    if (id === 'live') s.fixedMinute = s.fixedMinute >= 0 ? -1 : climate(s).minute
    if (id === 'ambience') {
      s.ambience = !s.ambience
      if (s.ambience) sound.enable('ambience')
      sound.mix.preset = 'custom'
      sound.persist()
    }
    if (id === 'snow') s.weather = climate(s).weather === 'snow' ? 'clear' : 'snow'
    return refreshEnvironment()
  }
  if (id === 'duration') {
    dialog.querySelector('input').value = key
    dialog
      .querySelectorAll('[data-action=duration]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === key))
    return
  }
  if (id === 'start') {
    const input = dialog.querySelector('input')
    if (!input.reportValidity()) return input.focus()
    return startSession('focus', Number(input.value))
  }
  if (id === 'break') return startSession('break', 5)
  if (id === 'stop' || id === 'pause') {
    if (!data.timer || !remaining(data.timer)) return checkTimer()
    if (sync.live)
      return command({
        op: id === 'stop' ? 'stop' : data.timer.paused ? 'resume' : 'pause',
        id: current.event.id
      })
    if (id === 'stop') return finishSession(false)
    togglePause(data.timer)
    log((data.timer.paused ? '暂停' : '继续') + (data.timer.kind === 'focus' ? '专注' : '休息'))
    showSession(data.timer)
    if (data.timer.kind === 'focus') v.bule.act(data.timer.paused ? 'pause' : 'focus')
    return checkTimer()
  }
  if (['holiday', 'play', 'settings', 'help', 'confirmReset', 'weather', 'journal', 'focus'].includes(id))
    return panel === id ? close() : openPanel(id)
  if (['auto', 'music', 'lights', 'smartLights', 'sunlight', 'motion', 'lightning', 'eco'].includes(id))
    return toggle(id)
  if (id === 'festive') {
    const left = toggleHoliday(data)
    v.sync()
    v.updateCamera()
    v.bule.reconcile()
    follow(true)
    save()
    openPanel('holiday')
    if (left) notify(left + ' 件装饰没有空位')
    return
  }
  close()
  switch (id) {
    case 'edit':
    case 'decorate':
      bubble.hidden = true
      e.mode(true, id === 'decorate' ? '圣诞' : '家具')
      break
    case 'done':
      e.mode(false)
      follow(true)
      notify(stored ? '布置已保存' : '已完成布置，本地存储不可用')
      break
    case 'add':
      e.add(key)
      break
    case 'tab':
      e.finish()
      e.showTab(key)
      break
    case 'rotate':
      e.rotate()
      break
    case 'remove':
      e.remove()
      break
    case 'cancel':
      e.finish()
      break
    case 'accept':
      e.commit()
      break
    case 'undo':
    case 'redo':
      e.undo(id === 'redo')
      break
    case 'reset':
      delete data.stowed
      Object.assign(data, defaults(), { journal: data.journal })
      v.sync()
      v.quality()
      v.bule.reset()
      if (sync.live) command({ op: 'act', action: 'idle' })
      v.resetCamera()
      sound.update()
      syncButtons()
      save()
      bubble.hidden = true
      notify('已恢复默认布局')
      break
    case 'plus':
    case 'minus':
      v.zoom(id === 'plus' ? 1.17 : 1 / 1.17)
      save()
      break
    case 'resetCamera':
      v.resetCamera()
      save()
      break
    case 'photo':
      v.photo()
      notify('已拍下小屋照片')
      break
    case 'sleep':
    case 'drink':
    case 'watch':
    case 'wake':
    case 'happy':
    case 'read':
    case 'rest':
      v.bule.act(id)
      if (id === 'read') sayAction('read')
      break
    case 'call':
      v.bule.go({ x: Math.sin(data.camera.yaw) * 2.4, z: Math.cos(data.camera.yaw) * 2.4 })
      sayAction('call')
      break
  }
}
$('#ui').addEventListener('click', (event) => {
  const b = event.target.closest('button')
  if (b?.dataset.local) {
    const op = b.dataset.local
    if (op === 'pick') dialog.querySelector('[data-local=files]')?.click()
    else if (op === 'prev') sound.local.prev()
    else if (op === 'next') sound.local.next()
    else if (op === 'toggle') sound.local.togglePlay()
    else if (op === 'loop') sound.local.cycleLoop()
    else if (op === 'select') sound.local.select(b.dataset.id)
    else if (op === 'remove') sound.local.remove(b.dataset.id)
    else if (op === 'clear') sound.local.clear()
    save()
    syncButtons()
    return
  }
  if (b && b.dataset.action) action(b.dataset.action, b.dataset.key)
  else if (event.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      close()
  }
})
dialog.addEventListener('cancel', (ev) => {
  ev.preventDefault()
  close()
})
dialog.addEventListener('input', (event) => {
  const field = event.target
  if (field.dataset.mix) {
    sound.input(field)
    sound.update()
    save()
    syncButtons()
    if (field.type !== 'range') refreshSoundPanel()
    else if (field.dataset.channel) dialog.querySelector('[data-mix=preset]').value = 'custom'
    return
  }
  if (field.dataset.pref)
    return display.set(field.dataset.pref, field.type === 'checkbox' ? field.checked : field.value)
  if (event.target.type === 'number') {
    dialog
      .querySelectorAll('[data-action=duration]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === event.target.value))
    return
  }
  if (event.target.type !== 'range') return
  data.settings.volume = Number(event.target.value)
  sound.update()
  save()
})
async function importLocalAudio(files) {
  const added = await sound.local.addFiles(files)
  save()
  syncButtons()
  refreshSoundPanel()
  notify(added.length ? '已添加 ' + added.length + ' 首本地音乐' : '请选择支持的音频文件')
}
dialog.addEventListener('change', (event) => {
  if (event.target.dataset.local === 'files') {
    if (event.target.files?.length) importLocalAudio(event.target.files)
    event.target.value = ''
    return
  }
  if (event.target.type !== 'time' || !event.target.value) return
  data.settings.fixedMinute = event.target.valueAsNumber / 60000
  refreshEnvironment()
})
dialog.addEventListener('dragover', (event) => {
  const zone = event.target.closest('.localAudio')
  if (!zone) return
  event.preventDefault()
  zone.querySelector('.localDrop')?.classList.add('over')
})
dialog.addEventListener('dragleave', (event) => {
  const zone = event.target.closest('.localAudio')
  if (zone && !zone.contains(event.relatedTarget))
    zone.querySelector('.localDrop')?.classList.remove('over')
})
dialog.addEventListener('drop', (event) => {
  const zone = event.target.closest('.localAudio')
  if (!zone) return
  event.preventDefault()
  zone.querySelector('.localDrop')?.classList.remove('over')
  if (event.dataTransfer?.files?.length) importLocalAudio(event.dataTransfer.files)
})
function tap(x, y) {
  if (data.timer) return
  if (v.editing) {
    if (e.adding) {
      e.move(x, y)
      e.commit()
    } else e.choose(v.pick(x, y))
    return
  }
  const obj = v.pick(x, y)
  bubble.hidden = true
  if (obj?.type === 'bule') return v.bule.act('happy')
  if (obj && !catalog[obj.type]?.rug) return v.bule.interact(obj)
  const point = v.onPlane(x, y)
  if (point && Math.abs(point.x) < W / 2 && Math.abs(point.z) < D / 2) v.bule.go({ x: point.x, z: point.z })
}
let drag = null,
  pinch = null
const touches = new Map()
const coords = (ev) => ({ x: ev.clientX, y: ev.clientY })
function pair() {
  const [a, b] = touches.values()
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, len: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
}
canvas.addEventListener('pointerdown', (ev) => {
  if (display.mode) return
  if (panel) {
    close()
    return
  }
  canvas.setPointerCapture(ev.pointerId)
  const { x, y } = coords(ev)
  touches.set(ev.pointerId, { x, y })
  if (touches.size >= 2) {
    drag = null
    pinch = pair()
    e.cancelDrag()
    return
  }
  const pan = ev.button === 2 || ev.shiftKey
  const obj = v.editing && !e.adding && !pan ? v.pick(x, y) : null
  drag = {
    x,
    y,
    pan,
    obj,
    offset: obj ? e.dragOffset(obj, x, y) : null,
    moved: false,
    c: { ...data.camera }
  }
})
canvas.addEventListener('pointermove', (ev) => {
  if (display.mode) return
  const { x, y } = coords(ev)
  if (!touches.has(ev.pointerId)) {
    if (!v.editing && ev.pointerType === 'mouse') {
      const p = v.screen(v.bule.p.position)
      const radius = Math.min(innerWidth, innerHeight) * 0.32
      const near = Math.hypot(x - p.x, y - p.y) < radius
      v.bule.look.x = near ? (x - p.x) / radius : 0
      v.bule.look.y = near ? (p.y - y) / radius : 0
    }
    if (e.adding && ev.pointerType === 'mouse') {
      // Leave the last preview in the room while crossing to the editing controls.
      const bar = $('#editor').getBoundingClientRect()
      if (y < bar.top - 12) e.move(x, y)
    }
    return
  }
  touches.set(ev.pointerId, { x, y })
  const cam = data.camera
  if (pinch && touches.size >= 2) {
    const now = pair()
    v.zoom(now.len / pinch.len, pinch.x, pinch.y)
    cam.x += (now.x - pinch.x) / innerWidth
    cam.y += (now.y - pinch.y) / innerHeight
    v.updateCamera()
    pinch = now
    return
  }
  if (!drag) return
  const dx = x - drag.x,
    dy = y - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 5) return
  if (drag.obj && !drag.moved) e.choose(drag.obj)
  drag.moved = true
  if (drag.pan) {
    cam.x = drag.c.x + dx / innerWidth
    cam.y = drag.c.y + dy / innerHeight
  } else if (drag.obj) return e.move(x, y, drag.offset)
  else if (e.adding) return e.move(x, y)
  else {
    cam.yaw = drag.c.yaw - dx * 0.0074
    cam.pitch = drag.c.pitch + dy * 0.006
  }
  v.updateCamera()
})
canvas.addEventListener('pointerup', (ev) => {
  if (display.mode) {
    if (v.bule.state === 'sleep' && !data.timer) {
      const picked = v.pick(ev.clientX, ev.clientY)
      if (picked?.type === 'bule' || (picked?.type === 'bed' && picked.id === v.bule.target?.id))
        display.wake()
    }
    return
  }
  touches.delete(ev.pointerId)
  if (touches.size < 2) pinch = null
  if (drag && !drag.pan) {
    if (!drag.moved) tap(ev.clientX, ev.clientY)
    else if (drag.obj || e.adding) e.commit(!!drag.obj)
  }
  drag = null
  save()
})
canvas.addEventListener('pointercancel', () => {
  drag = pinch = null
  touches.clear()
  e.cancelDrag()
})
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault())
canvas.addEventListener(
  'wheel',
  (ev) => {
    ev.preventDefault()
    if (display.mode) return
    v.zoom(Math.exp(-clamp(ev.deltaY, -170, 170) * 0.0018), ev.clientX, ev.clientY)
    clearTimeout(saveTimer)
    saveTimer = setTimeout(save, 160)
  },
  { passive: false }
)
window.addEventListener('keydown', (ev) => {
  if (dialog.open) return
  if (ev.key === 'Escape') {
    if (panel) close()
    else if (v.editing) e.selected ? e.finish() : action('done')
  } else if (v.editing) {
    if (ev.code === 'KeyR') e.rotate()
    if (ev.key === 'Delete' || ev.key === 'Backspace') e.remove()
    if (ev.code === 'KeyZ' && (ev.metaKey || ev.ctrlKey)) {
      ev.preventDefault()
      e.undo(ev.shiftKey)
    }
  }
})
syncButtons()
for (const event of ['pointerdown', 'keydown'])
  window.addEventListener(event, sound.unlock, { capture: true })
async function boot() {
  if (!canMigrate) notify('无法备份原存档，本次不会覆盖浏览器记录')
  const online = await sync.start()
  booting = false
  if (!online) {
    if (data.timer) sit()
    arrive()
  }
}
boot()
// Only an actual visit, return to the foreground or user input marks a new day.
for (const name of ['pageshow', 'focus', 'pointerdown', 'keydown']) window.addEventListener(name, arrive)
let skyWake
function scheduleSky() {
  clearTimeout(skyWake)
  if (document.hidden && !sound.audible()) return
  skyWake = setTimeout(
    () => {
      v.environment()
      scheduleSky()
    },
    60000 - (Date.now() % 60000) + 10
  )
}
scheduleSky()
window.addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save()
    if (!booting) checkTimer()
  } else {
    arrive()
    command({ op: 'refresh' })
    if (!booting) checkTimer()
    v.environment()
    greet()
  }
  scheduleSky()
})
if (import.meta.env.DEV && location.search.includes('test'))
  window.app = { sound, display, data, view: v, editor: e, sync }
