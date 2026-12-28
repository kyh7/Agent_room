import { daylight, localSky, skyWeights } from './daylight.js'
// Room time drives the scene and habits. Timers and the journal always use real time.
export const phases = { dawn: '清晨', day: '白天', dusk: '黄昏', night: '夜晚' }
export const skies = {
  auto: '自动',
  local: '跟随当地',
  clear: '晴朗',
  cloudy: '阴天',
  rain: '下雨',
  snow: '飘雪',
  storm: '雷雨',
  fog: '雾天'
}
export const pad = (n) => String(n).padStart(2, '0')
export const clockText = (minutes) => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
export const hkDate = (ms) => new Date(ms + 8 * 3600000)
export function climate(settings, now = Date.now()) {
  const date = hkDate(now)
  const local = settings.weather === 'local' ? localSky(settings, now) : null
  const minute =
    settings.fixedMinute < 0
      ? (local?.minute ?? date.getUTCHours() * 60 + date.getUTCMinutes())
      : settings.fixedMinute
  const hour = minute / 60
  const light = daylight(minute, local?.sun)
  let weather = local?.weather ?? settings.weather
  if (weather === 'auto') {
    // Stable within each 45-minute interval, including across reloads.
    const slot = Math.floor(now / 2700000)
    const n = Math.sin(slot * 12.9898) * 43758.5453
    const roll = n - Math.floor(n)
    const month = local?.date ? Number(local.date.slice(5, 7)) : date.getUTCMonth() + 1
    weather =
      month === 12 || month <= 2
        ? roll < 0.45
          ? 'clear'
          : roll < 0.68
            ? 'rain'
            : roll < 0.88
              ? 'snow'
              : roll < 0.95
                ? 'fog'
                : 'storm'
        : month >= 5 && month <= 9
          ? roll < 0.42
            ? 'clear'
            : roll < 0.78
              ? 'rain'
              : roll < 0.86
                ? 'fog'
                : 'storm'
          : roll < 0.52
            ? 'clear'
            : roll < 0.78
              ? 'rain'
              : roll < 0.92
                ? 'fog'
                : 'storm'
  }
  const degrees = Number.isFinite(local?.temperature) ? Math.round(local.temperature) + '°C' : ''
  const sun = local?.sun
  const sunlight = !sun
    ? ''
    : sun.polar
      ? sun.polar === 'day'
        ? '极昼'
        : '极夜'
      : '日出 ' + clockText(sun.rise) + ' · 日落 ' + clockText(sun.set)
  return {
    ...local,
    ...light,
    minute,
    hour,
    weather,
    degrees,
    sunlight,
    weights: skyWeights(light.solarHour)
  }
}

export function bedtime({ hour, local, phase }) {
  return local
    ? hour < 5 || hour >= 23 || (phase === 'night' && (hour < 8 || hour >= 21))
    : hour < 7 || hour >= 22
}

export function routine(hour, weather, previous, random = Math.random, sky) {
  const choices =
    hour < 10 && (sky?.local ? bedtime(sky) : hour < 7)
      ? { sleep: 76, read: 6, watch: 4, yawn: 7, drink: 3, walk: 4 }
      : hour < 10
        ? { stretch: 19, drink: 23, watch: 18, water: 15, walk: 10, read: 10, spin: 5 }
        : hour < 18
          ? { study: 29, read: 15, water: 10, spin: 9, drink: 9, walk: 9, rest: 8, watch: 6, stretch: 5 }
          : hour < 22
            ? { walk: 18, watch: 20, read: 15, drink: 14, rest: 12, spin: 9, water: 6, stretch: 6 }
            : { study: 24, read: 21, yawn: 12, drink: 7, watch: 12, walk: 5, sleep: 19 }
  if (weather !== 'clear' && hour >= 7) choices.watch += 10
  if (sky?.local ? sky.phase === 'dusk' : hour >= 16.5 && hour < 18.6) choices.watch += 16
  if (sky?.local) {
    if (sky.phase === 'dawn') choices.stretch = (choices.stretch || 0) + 16
    if (hour >= 20 && bedtime(sky)) choices.sleep = (choices.sleep || 0) + 25
    if (sky.temperature <= 8) choices.drink += 20
    if (sky.temperature >= 30) {
      choices.drink = 1
      choices.rest = (choices.rest || 0) + 16
      choices.water = (choices.water || 0) + 12
    }
    if (['rain', 'storm', 'snow'].includes(weather)) choices.read += 14
  }
  if (previous !== 'sleep' && previous in choices) choices[previous] *= 0.12
  let value = random() * Object.values(choices).reduce((a, b) => a + b, 0)
  for (const [action, weight] of Object.entries(choices)) if ((value -= weight) < 0) return action
  return 'walk'
}
export function newTimer(kind, minutes, now = Date.now()) {
  return { kind, minutes, end: now + minutes * 60000, paused: 0 }
}
export function remaining(session, now = Date.now()) {
  return session.paused || Math.max(0, session.end - now)
}
export function togglePause(session, now = Date.now()) {
  const left = remaining(session, now)
  if (!left) return
  if (session.paused) {
    session.end = now + left
    session.paused = 0
  } else {
    session.paused = left
    session.end = 0
  }
}
export function validTimer(t) {
  return (
    t &&
    ['focus', 'break'].includes(t.kind) &&
    Number.isInteger(t.minutes) &&
    t.minutes >= 1 &&
    t.minutes <= 120 &&
    Number.isSafeInteger(t.end) &&
    t.end >= 0 &&
    t.end <= 8640000000000000 - 28800000 &&
    Number.isInteger(t.paused) &&
    t.paused >= 0 &&
    t.paused <= t.minutes * 60000 &&
    !!t.end !== !!t.paused
  )
}
export const logLimit = 100
export const memoryLogLimit = 200
// Only the display history rolls over. The calendar stores every visit and completed session.
const important = (text) => text.startsWith('BULE 说「') || /^完成专注 · [0-9]+ 分钟$/.test(text)
export function journalHistory(entries) {
  const seen = new Set()
  let routine = 0,
    special = 0
  return entries
    .filter(
      (e) =>
        Number.isSafeInteger(e?.at) &&
        e.at > 0 &&
        e.at < 8640000000000000 - 28800000 &&
        typeof e.text === 'string'
    )
    .map(({ at, text, auto, count, since }) => {
      // Browser storage can contain unrelated or malformed fields.
      if (auto !== true || important(text)) return { at, text }
      const group =
        Number.isSafeInteger(since) &&
        since > 0 &&
        since <= at &&
        at - since < 300000 &&
        Number.isSafeInteger(count) &&
        count > 1 &&
        count <= 300000
      return { at, text, auto, ...(group ? { since, count } : {}) }
    })
    .sort((a, b) => b.at - a.at)
    .filter((e) => {
      const start = e.since ?? e.at
      const key = start + '|' + e.text
      if (seen.has(key)) return false
      seen.add(key)
      return important(e.text) ? ++special <= memoryLogLimit : ++routine <= logLimit
    })
}
export function record(data, text, at = Date.now(), auto = false) {
  const entry = { at, text }
  if (auto) {
    entry.auto = true
    const prior = data.journal.find((e) => e.auto && e.text === text)
    if (
      prior &&
      at >= prior.at &&
      at - (prior.since ?? prior.at) < 300000 &&
      Math.floor((at + 28800000) / 86400000) === Math.floor((prior.at + 28800000) / 86400000)
    ) {
      entry.since = prior.since ?? prior.at
      entry.count = (prior.count || 1) + 1
      data.journal.splice(data.journal.indexOf(prior), 1)
    }
  }
  data.journal.unshift(entry)
  // Inserting one entry can only overflow its own category.
  const special = important(text)
  let left = special ? memoryLogLimit : logLimit
  const excess = data.journal.findIndex((e) => important(e.text) === special && --left < 0)
  if (excess >= 0) data.journal.splice(excess, 1)
}
