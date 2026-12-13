// Map local civil time onto the existing harbour and lamp animation curves.
// Keep the real clock separate so the hands and the daily routine never run faster.
const wrap = (m) => ((m % 1440) + 1440) % 1440
const smooth = (x, a, b) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function skyWeights(hour) {
  const morning = smooth(hour, 5.55, 6.55)
  const noon = smooth(hour, 7.4, 9.5)
  const evening = smooth(hour, 15.95, 17.82)
  const late = smooth(hour, 18.15, 19.98)
  return { night: 1 - morning + late, dawn: morning - noon, day: noon - evening, dusk: evening - late }
}
export function daylight(minute, sun) {
  if (!sun) {
    const hour = minute / 60
    const phase = hour < 6 || hour >= 19.5 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : 'dusk'
    return { phase, solarHour: hour, moments: [420, 840, 1080, 1380] }
  }
  if (sun.polar)
    return {
      phase: sun.polar,
      solarHour: sun.polar === 'day' ? 12 : 0,
      moments: sun.polar === 'day' ? [null, 720, null, null] : [null, null, null, 0]
    }
  const { rise, set, twilight } = sun
  const length = wrap(set - rise)
  const gold = Math.min(60, length / 4, twilight * 1.6)
  const start = rise - twilight
  const m = wrap(minute - start)
  const noon = twilight + length / 2
  const evening = twilight + length
  const end = evening + twilight
  const phase = m < twilight + gold ? 'dawn' : m < evening - gold ? 'day' : m < end ? 'dusk' : 'night'
  const keys = [
    [0, 5.55],
    [twilight, 6.55],
    [twilight + gold, 9],
    [noon, 12],
    [evening - gold, 17],
    [evening, 18.15],
    [end, 20],
    [1440, 29.55]
  ]
  const i = keys.findIndex(([at]) => at > m)
  const [a, x] = keys[i - 1],
    [b, y] = keys[i]
  const solarHour = (x + ((y - x) * (m - a)) / (b - a)) % 24
  const moments = [rise, start + noon, set, start + (end + 1440) / 2].map((v) => wrap(Math.round(v)))
  return { phase, solarHour, moments }
}

let zone, formatter
export function localClock(ms, timeZone) {
  if (zone !== timeZone || !formatter) {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    })
    zone = timeZone
  }
  const parts = {}
  for (const { type, value } of formatter.formatToParts(ms)) parts[type] = value
  return {
    day: [parts.year, parts.month, parts.day].join('-'),
    minute: Number(parts.hour) * 60 + Number(parts.minute)
  }
}

// Reports live only in memory. JSON saves, joins and rotating backups omit them.
const reports = new WeakMap()
export function setReport(settings, report) {
  if (report) reports.set(settings, report)
  else reports.delete(settings)
}
export function reportFor(settings) {
  return reports.get(settings)
}
export function localSky(settings, now) {
  const report = reportFor(settings)
  const clock = report?.zone && localClock(now, report.zone)
  const sun = report?.days?.[clock?.day]
  const age = now - report?.at
  const usable = age >= -60000 && age < 6 * 3600000
  const issue =
    report?.issue || (!report ? '请打开 BULE.app' : !usable || !sun || age > 35 * 60000 ? '等待更新' : '')
  const status = issue ? issue + (usable ? ' · 缓存' : ' · 模拟天气') : ''
  return {
    local: true,
    city: report?.city,
    zone: report?.zone,
    date: clock?.day,
    sun,
    status,
    minute: clock?.minute,
    weather: usable ? report.weather : 'auto',
    temperature: usable ? report.temperature : undefined
  }
}
