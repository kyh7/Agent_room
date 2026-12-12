// Room time drives the scene and habits. Timers and the journal always use real time.
export const phases = { dawn: '清晨', day: '白天', dusk: '黄昏', night: '夜晚' }
export const skies = { auto: '自动', clear: '晴朗', rain: '下雨', snow: '飘雪', storm: '雷雨', fog: '雾天' }
export const pad = (n) => String(n).padStart(2, '0')
export const clockText = (minutes) => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
export const hkDate = (ms) => new Date(ms + 8 * 3600000)
export function climate(settings, now = Date.now()) {
  const date = hkDate(now)
  const minute =
    settings.fixedMinute < 0 ? date.getUTCHours() * 60 + date.getUTCMinutes() : settings.fixedMinute
  const hour = minute / 60
  const phase = hour < 6 || hour >= 19.5 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : 'dusk'
  let weather = settings.weather
  if (weather === 'auto') {
    // Stable within each 45-minute interval, including across reloads.
    const slot = Math.floor(now / 2700000)
    const n = Math.sin(slot * 12.9898) * 43758.5453
    const roll = n - Math.floor(n)
    const month = date.getUTCMonth() + 1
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
  return { minute, hour, phase, weather }
}

export function routine(hour, weather, previous, random = Math.random) {
  const choices =
    hour < 7
      ? { sleep: 76, read: 6, watch: 4, yawn: 7, drink: 3, walk: 4 }
      : hour < 10
        ? { stretch: 19, drink: 23, watch: 18, water: 15, walk: 10, read: 10, spin: 5 }
        : hour < 18
          ? { study: 29, read: 15, water: 10, spin: 9, drink: 9, walk: 9, rest: 8, watch: 6, stretch: 5 }
          : hour < 22
            ? { walk: 18, watch: 20, read: 15, drink: 14, rest: 12, spin: 9, water: 6, stretch: 6 }
            : { study: 24, read: 21, yawn: 12, drink: 7, watch: 12, walk: 5, sleep: 19 }
  if (weather !== 'clear' && hour >= 7) choices.watch += 10
  if (hour >= 16.5 && hour < 18.6) choices.watch += 16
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
export const logLimit = 300
export function record(data, text, at = Date.now()) {
  data.journal.unshift({ at, text })
  data.journal.length = Math.min(data.journal.length, logLimit)
}
