import { defaults, restore, W, D, navigate, solids, dist } from '../src/layout.js'
import {
  bedtime,
  climate,
  newTimer,
  remaining,
  togglePause,
  record,
  skies,
  logLimit,
  clockText
} from '../src/life.js'
import { reportFor, setReport } from '../src/daylight.js'
import { forecast, placeFor } from './forecast.js'
import { dateKey, mergeMemory, fromJournal, visit, occasions, summary } from '../src/memory.js'
import {
  activityDuration,
  arriveAction,
  chooseTarget,
  nextHabit,
  labelFor,
  weatherLine,
  moods,
  greetings
} from '../src/habits.js'

export function initial(memory, now) {
  return {
    version: 1,
    rev: 0,
    room: defaults(),
    memory: mergeMemory(memory),
    event: { action: 'idle', id: 0, at: now, until: now + 6000 },
    awake: 0,
    previous: '',
    timerChanged: 0
  }
}
const allowed = Object.keys(moods).filter(
  (x) => !['edit', 'focus', 'pause', 'celebrate', 'walk'].includes(x)
)
export function reduce(s, c, now) {
  const r = s.room
  const log = (text, at = now) => record(r, text, at)
  const sky = () => climate(r.settings, now)
  function act(name, { auto = false, item, dest } = {}) {
    const plan = chooseTarget(
      r,
      name,
      r.items.find((i) => i.id === item),
      auto
    )
    const action = plan.action
    if (!auto && (action === 'wake' || ['rest', 'sleep'].includes(s.event.action))) s.awake = now + 75000
    let travel = 0
    if (!r.timer && (plan.item || dest)) {
      const route = navigate(r.position, plan.item || dest, solids(r.items))
      for (const point of route) {
        travel += dist(r.position, point) / (auto ? 1.28 : 2.72)
        r.position = { x: point.x, z: point.z }
      }
    }
    const after = action === 'come' ? arriveAction() : undefined
    const duration =
      action === 'idle' ? 4 + Math.random() * 6 : activityDuration(after === 'happy' ? 'happy' : action)
    s.event = {
      action,
      at: now,
      id: s.event.id + 1,
      auto,
      item: plan.item?.id,
      dest,
      ...(after ? { after } : {}),
      until: r.timer?.kind === 'focus' ? null : now + Math.round((duration + travel) * 1000),
      night: bedtime(sky())
    }
    if (action !== 'idle') s.previous = action
    if (action === 'study') s.event.note = now + 10000 + Math.floor(Math.random() * 12000)
    if (action === 'walk') log('在小屋里散步')
    else if (
      !Object.hasOwn(greetings, action) &&
      !['idle', 'come', 'focus', 'pause', 'celebrate'].includes(action)
    )
      log(labelFor(action, sky()))
  }
  function seat() {
    const t = r.timer
    act(t.kind === 'break' ? 'rest' : t.paused ? 'pause' : 'focus', {
      item: t.kind === 'break' ? r.items.find((i) => i.type === 'sofa')?.id : undefined
    })
  }
  function finish(done) {
    const t = r.timer,
      study = t.kind === 'focus'
    r.timer = null
    s.timerChanged = now
    const seconds = Math.max(0, Math.round((t.minutes * 60000 - remaining(t, now)) / 1000))
    log(
      (done ? '完成' : '提前结束') +
        (study ? '专注' : '休息') +
        ' · ' +
        (seconds < 60 ? seconds + ' 秒' : Math.floor(seconds / 60) + ' 分钟'),
      done ? t.end : now
    )
    if (done && study) s.memory.sessions[t.end] = t.minutes
    act(done && study ? 'celebrate' : 'stretch')
    if (done) s.event.completed = t.kind
  }
  function advance() {
    if (r.timer) {
      if (!remaining(r.timer, now)) return finish(true)
      if (r.timer.kind !== 'break') return
      if (!r.settings.auto || r.timer.paused) {
        s.event.until = null
        delete s.event.note
        return
      }
      if (s.event.until === null) s.event.until = now + 10000
    }
    const e = s.event
    if (e.action === 'sleep' && e.night && !bedtime(sky())) return act('wake', { auto: true })
    if (e.until !== null && now >= e.until) {
      if (e.action === 'sleep') act('wake', { auto: true })
      else if (e.action !== 'idle') act('idle', { auto: true })
      else if (!r.settings.auto) e.until = null
      else {
        const { action, dest } = nextHabit(sky(), s.previous, s.awake > now, r.position, r.items)
        act(action, { auto: true, dest })
      }
    } else if (e.note && e.note <= now) {
      log('在书桌前写笔记')
      e.note = now + 28000 + Math.floor(Math.random() * 24000)
    }
  }
  function settings(p) {
    if (Object.hasOwn(skies, p?.weather)) {
      r.settings.weather = p.weather
      if (p.weather !== 'local') setReport(r.settings, null)
    }
    if (Number.isInteger(p?.fixedMinute) && p.fixedMinute >= -1 && p.fixedMinute < 1440)
      r.settings.fixedMinute = p.fixedMinute
    if (typeof p?.auto === 'boolean') r.settings.auto = p.auto
    if (r.settings.auto && !r.timer && s.event.until === null) s.event.until = now + 4000
  }
  if (c.op === 'forecast' && !c.web && r.settings.weather === 'local') {
    const cached = c.moved ? {} : reportFor(r.settings)
    let report
    if (c.issue === 'denied') report = { issue: '定位未授权' }
    else if (c.issue === 'disconnected') report = { ...cached, issue: '请打开 BULE.app' }
    else if (c.issue === 'location') report = { ...cached, issue: '暂时无法定位' }
    else if (c.issue === 'loading') report = { ...cached, issue: '正在定位' }
    else if (c.issue === 'network') report = { ...placeFor(c), ...cached, issue: '网络暂不可用' }
    else {
      try {
        report = forecast(c, now)
      } catch {
        report = { ...cached, issue: '天气更新失败' }
      }
    }
    setReport(r.settings, report)
  }
  advance()
  switch (c.op) {
    case 'join': {
      const old = restore(JSON.stringify(c.room ?? null))
      s.memory = mergeMemory(c.memory, fromJournal(old.journal), s.memory)
      const seen = new Set()
      r.journal = [...r.journal, ...old.journal]
        .sort((a, b) => b.at - a.at)
        .filter((x) => {
          const k = x.at + '|' + x.text
          if (seen.has(k)) return false
          seen.add(k)
          return true
        })
        .slice(0, logLimit)
      if (c.room && ((c.legacy && !s.settingsChanged) || c.offlineAt > (s.settingsChanged || 0))) {
        settings(old.settings)
        s.settingsChanged = now
      }
      if (c.room && ((c.legacy && !s.layoutChanged) || c.layoutAt > (s.layoutChanged || 0))) {
        r.items = old.items
        r.position = old.position
        r.stowed = old.stowed
        s.layoutChanged = now
      }
      // Offline edits may replace only the same timer we last showed to this browser.
      const match =
        c.baseTimer &&
        r.timer &&
        ['end', 'paused', 'kind', 'minutes'].every((k) => c.baseTimer[k] === r.timer[k])
      if (c.timerAt > s.timerChanged && match) {
        r.timer = old.timer
        s.timerChanged = now
        if (r.timer) seat()
        else act('idle')
      } else if (
        !r.timer &&
        old.timer &&
        !s.memory.sessions[old.timer.end] &&
        (!s.timerChanged || (!c.baseTimer && c.timerAt > s.timerChanged))
      ) {
        r.timer = old.timer
        s.timerChanged = now
        seat()
      } else if (!r.timer && c.timerAt > s.timerChanged && !old.timer) s.timerChanged = now
      break
    }
    case 'visit': {
      const v = visit(s.memory, now, { sky: sky(), items: r.items, lights: r.settings.lights })
      if (v) {
        log('BULE 说「' + v.message + '」', now)
        if (!r.timer && s.event.action === 'idle') act(v.action)
        s.greeting = v
      }
      break
    }
    case 'layout': {
      const old = restore(JSON.stringify(c.room))
      if (!Array.isArray(c.room?.items) || JSON.stringify(old.items) !== JSON.stringify(c.room.items)) break
      r.items = old.items
      r.stowed = old.stowed
      s.layoutChanged = now
      break
    }
    case 'settings':
      settings(c)
      s.settingsChanged = now
      break
    case 'act':
      if (!r.timer && allowed.includes(c.action)) {
        let a = c.action
        if (
          a === 'come' &&
          !(
            Number.isFinite(c.dest?.x) &&
            Number.isFinite(c.dest?.z) &&
            Math.abs(c.dest.x) <= W / 2 &&
            Math.abs(c.dest.z) <= D / 2
          )
        )
          break
        if (a === 'happy') {
          s.taps = (now - s.lastTap < 1050 ? s.taps : 0) + 1
          s.lastTap = now
          if (s.event.action === 'sleep') a = 'wake'
          else if (s.taps >= 3) a = 'shy'
        }
        act(a, { item: c.item, dest: a === 'come' ? { x: c.dest.x, z: c.dest.z } : undefined })
      }
      break
    case 'refresh':
      // Only extend the same activity, and only for a short renewable period.
      if (!r.timer && c.sustain === s.event.id && ['study', 'sleep', 'read'].includes(s.event.action)) {
        s.event.until = Math.max(s.event.until, now + 36000)
      }
      break
    case 'start':
      if (
        !r.timer &&
        Number.isInteger(c.minutes) &&
        c.minutes >= 1 &&
        c.minutes <= 120 &&
        ['focus', 'break'].includes(c.kind)
      ) {
        r.timer = newTimer(c.kind, c.minutes, now)
        s.timerChanged = now
        log((c.kind === 'focus' ? '开始专注' : '开始休息') + ' · ' + c.minutes + ' 分钟')
        seat()
      }
      break
    case 'pause':
    case 'resume':
    case 'stop':
      if (!r.timer || c.id !== s.event.id) break
      if (c.op === 'stop') finish(false)
      else if ((c.op === 'resume') === !!r.timer.paused) {
        togglePause(r.timer, now)
        s.timerChanged = now
        log((r.timer.paused ? '暂停' : '继续') + (r.timer.kind === 'focus' ? '专注' : '休息'))
        seat()
      }
  }
  advance()
}
export function snapshot(s, now, web = false) {
  const { room: r, event, memory, rev } = s
  const sky = climate(r.settings, now)
  const { minute, weather, phase, weights, degrees, sunlight, status, city, zone } = sky
  const day = dateKey(now),
    stats = summary(memory),
    entry = memory.visits[day]
  const feast = occasions(day, stats.first, entry ? stats.count : 0)[0]
  const { fixedMinute, auto } = r.settings
  return {
    rev,
    event,
    timer: r.timer,
    settings: { weather: r.settings.weather, fixedMinute, auto },
    weather,
    phase,
    weights,
    degrees,
    sunlight,
    status,
    city,
    zone,
    ...(web ? { report: reportFor(r.settings) } : {}),
    clock: clockText(minute),
    day,
    days: stats.count,
    today: stats.byDay[day] || 0,
    festival: feast?.[2],
    occasion: feast?.[0],
    label: labelFor(event.action, sky),
    weatherLine: weatherLine(event.action, sky, {
      seed: event.id,
      item: r.items.find((i) => i.id === event.item)?.type
    }),
    journal: web ? r.journal : r.journal.filter((x) => dateKey(x.at) === day),
    greeting: s.greeting?.at && now - s.greeting.at < 6100 ? s.greeting : undefined,
    ...(web ? { memory, layout: { items: r.items, stowed: r.stowed }, layoutChanged: s.layoutChanged } : {})
  }
}
