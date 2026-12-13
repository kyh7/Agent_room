import { localClock } from '../src/daylight.js'

const groups = {
  clear: [0, 1],
  cloudy: [2, 3],
  fog: [45, 48],
  rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82],
  snow: [71, 73, 75, 77, 85, 86],
  storm: [95, 96, 97, 99]
}
export function weatherFor(code) {
  return Object.keys(groups).find((key) => groups[key].includes(code))
}

// Solar hour angle at -6° (civil twilight) relative to -0.833° (apparent sunrise).
// Anchor both transitions to the provider's daily sunrise/sunset, in local minutes.
export function civilMinutes(day, latitude, length) {
  const rad = Math.PI / 180
  const n = (Date.parse(day) - Date.parse(day.slice(0, 4) + '-01-01')) / 86400000 + 1
  const dec = -23.44 * rad * Math.cos((2 * Math.PI * (n + 10)) / 365.2422)
  const lat = latitude * rad
  function angle(altitude) {
    const cos = (Math.sin(altitude * rad) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec))
    return Math.acos(Math.min(1, Math.max(-1, cos))) / rad
  }
  return Math.min(Math.max(1, Math.round(4 * (angle(-6) - angle(-0.833)))), (1440 - length) / 2 - 1)
}

export function placeFor({ city, zone }) {
  if (typeof zone !== 'string' || !zone) return {}
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return { zone, city: typeof city === 'string' ? city.slice(0, 64) : '' }
  } catch {
    return {}
  }
}

export function forecast({ data, city, zone }, now) {
  const { current, daily, latitude, timezone } = data
  const weather = weatherFor(current.weather_code)
  const temperature = current.temperature_2m
  if (
    !weather ||
    !Number.isFinite(temperature) ||
    Math.abs(temperature) > 100 ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(current.time) ||
    Math.abs(current.time * 1000 - now) > 5400000
  )
    throw Error('无效实况')
  const place = placeFor({ city, zone: zone || timezone })
  if (!place.zone) throw Error('缺少时区')
  const today = localClock(now, place.zone).day
  const days = {}
  for (const [i, stamp] of daily.time.entries()) {
    const day = localClock((stamp + 43200) * 1000, place.zone).day
    const duration = daily.daylight_duration[i]
    if (duration === 0 || duration >= 86340) {
      days[day] = { polar: duration === 0 ? 'night' : 'day' }
      continue
    }
    const start = daily.sunrise[i],
      end = daily.sunset[i]
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue
    const rise = localClock(start * 1000, place.zone).minute,
      set = localClock(end * 1000, place.zone).minute
    const length = (set - rise + 1440) % 1440
    if (length < 4 || length > 1436) continue
    days[day] = { rise, set, twilight: civilMinutes(day, latitude, length) }
  }
  if (!days[today]) throw Error('缺少日照数据')
  return { ...place, at: now, weather, temperature, days }
}
