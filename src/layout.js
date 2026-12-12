import { skies, logLimit, validTimer } from './life.js'
// Coordinates are in room units. Positive Z is the open edge opposite the window.
export const W = 12.4,
  D = 9.6,
  H = 5.05
export const catalog = {}
function define(type, name, category, w, d, h, extra = {}) {
  catalog[type] = { type, name, category, w, d, h, ...extra }
}
define('desk', '写字台', '家具', 3.78, 1.52, 1.32, { surface: 1.32 })
define('chair', '软垫椅', '家具', 1.22, 1.22, 1.79)
define('shelf', '藏书柜', '家具', 2.54, 1.03, 3.8, { surface: 3.8 })
define('sofa', '午夜沙发', '家具', 3.83, 1.59, 1.65)
define('bed', '星夜小床', '家具', 2.16, 3.56, 1.58)
define('table', '圆茶几', '家具', 1.92, 1.52, 0.78, { surface: 0.78, round: true })
define('stand', '床头柜', '家具', 1.12, 1.02, 1.12, { surface: 1.12 })
define('stool', '针织坐墩', '家具', 1.13, 1.13, 0.71, { round: true })
define('rug', '星月地毯', '家具', 5.36, 4.85, 0.026, { rug: true })
define('plant', '琴叶榕', '植物', 1.25, 1.25, 2.64, { round: true })
define('fern', '小蕨盆栽', '植物', 0.66, 0.66, 0.84, { prop: true, round: true })
define('flowers', '小雏菊', '植物', 0.5, 0.5, 0.87, { prop: true, round: true })
define('books', '一摞书', '摆件', 0.7, 0.5, 0.31, { prop: true })
define('book', '摊开的书', '摆件', 1.08, 0.7, 0.12, { prop: true })
define('mug', '热可可', '摆件', 0.44, 0.39, 0.4, { prop: true })
define('globe', '地球仪', '摆件', 0.75, 0.75, 0.99, { prop: true, round: true })
define('clock', '挂钟', '摆件', 1.05, 0.16, 1.05, { wall: true })
define('art', '月下山景', '摆件', 1.58, 0.14, 1.28, { wall: true })
define('memo', '灵感板', '摆件', 1.82, 0.14, 1.15, { wall: true })
define('lamp', '黄铜台灯', '灯饰', 0.79, 0.72, 1.18, { prop: true, light: true })
define('floorLamp', '落地灯', '灯饰', 1.04, 1.04, 3.31, { light: true, round: true })
define('nightLamp', '琥珀夜灯', '灯饰', 0.52, 0.52, 0.68, { prop: true, light: true, round: true })
define('candle', '烛光', '灯饰', 0.32, 0.32, 0.52, { prop: true, light: true, round: true })
define('tree', '圣诞树', '圣诞', 1.99, 1.99, 3.54, { round: true })
define('gifts', '礼物盒', '圣诞', 1.42, 0.99, 0.87)
define('wreath', '圣诞花环', '圣诞', 1.24, 0.28, 1.34, { wall: true })
define('garland', '星星彩灯', '圣诞', 4.02, 0.14, 0.86, { wall: true })
export const defaultSettings = {
  lights: true,
  smartLights: true,
  sunlight: true,
  motion: true,
  lightning: true,
  eco: false,
  curtain: 1,
  weather: 'snow',
  fixedMinute: -1,
  ambience: false,
  auto: true,
  music: false,
  volume: 0.35
}
export const initialCamera = { yaw: 0.66, pitch: 0.45, zoom: 1, x: 0, y: 0 }
export const defaults = () => ({
  version: 2,
  journal: [],
  timer: null,
  settings: { ...defaultSettings },
  camera: { ...initialCamera },
  position: { x: 0, z: 1.02 },
  items: [
    ['rug', 0, 0.75],
    ['shelf', -5.48, 2.53, 2],
    ['desk', -5.19, -1, 2],
    ['chair', -3.57, -0.86, 6],
    ['sofa', 0.22, -3.67],
    ['stand', -2.37, -3.9],
    ['plant', -4.4, -3.93],
    ['floorLamp', 4.34, -3.92],
    ['table', 2.54, 1.35, 1],
    ['fern', -4.48, 3.3],
    ['lamp', -5.37, -2.23, 2, 1.32],
    ['book', -4.92, -0.95, 2, 1.32],
    ['mug', -4.93, 0.13, 1, 1.32],
    ['books', -5.57, 0.37, 2, 1.32],
    ['globe', -5.48, 2.96, 2, 3.8],
    ['fern', -5.48, 1.75, 2, 3.8],
    ['flowers', -2.39, -4.03, 0, 1.12],
    ['books', 2.85, 1.29, 1, 0.78],
    ['mug', 2.17, 1.34, 1, 0.78],
    ['art', -6.19, -1.9, 2, 3.25],
    ['memo', -6.19, -0.01, 2, 3.02],
    ['clock', -3.76, -4.79, 0, 3.57],
    ['tree', 3.83, -1.36],
    ['gifts', 5.32, 0.12],
    ['wreath', 3.72, -4.79, 0, 3.95],
    ['garland', -6.19, -2.11, 2, 4.49],
    ['garland', -6.19, 1.91, 2, 4.49]
  ]
    .map(([type, x, z, r = 0, y = 0], i) => {
      return { id: 'base' + i, type, x, z, r, y }
    })
    .toSpliced(22, 0, { id: 'starBed', type: 'bed', x: 4.93, z: 2.58, r: 0, y: 0 })
})
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
export const angle = (i) => (i.r * Math.PI) / 4
export function local(p, i) {
  const a = angle(i),
    x = p.x - i.x,
    z = p.z - i.z
  return { x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) }
}
export function world(p, i) {
  const a = angle(i)
  return { x: i.x + p.x * Math.cos(a) + p.z * Math.sin(a), z: i.z - p.x * Math.sin(a) + p.z * Math.cos(a) }
}
export const support = (item, items) => {
  if (!catalog[item.type].prop || !item.y) return
  return items.find((i) => {
    const c = catalog[i.type],
      p = local(item, i)
    return c.surface === item.y && Math.abs(p.x) < c.w / 2 && Math.abs(p.z) < c.d / 2
  })
}
export const children = (item, items) => items.filter((i) => support(i, items)?.id === item.id)
export function moveWithChildren(items, original, next) {
  const family = children(original, items)
  return items.map((i) =>
    i.id === original.id
      ? next
      : family.includes(i)
        ? { ...i, ...world(local(i, original), next), r: (i.r + next.r - original.r + 8) % 8 }
        : i
  )
}
function radius(i, a) {
  const c = catalog[i.type],
    theta = angle(i) - a
  if (c.round) return 0.5 * Math.hypot(c.w * Math.cos(theta), c.d * Math.sin(theta))
  return 0.5 * (c.w * Math.abs(Math.cos(theta)) + c.d * Math.abs(Math.sin(theta)))
}
function overlaps(i, j) {
  const x = j.x - i.x,
    z = j.z - i.z
  for (const a of [angle(i), angle(j), Math.atan2(-z, x)]) {
    for (const t of [a, a + Math.PI / 2])
      if (Math.abs(x * Math.cos(t) - z * Math.sin(t)) >= radius(i, t) + radius(j, t) - 0.044) return false
  }
  return true
}
export function valid(i, items) {
  const c = catalog[i.type]
  if (c.wall) {
    const side = i.r === 2,
      along = side ? i.z : i.x
    if (Math.abs(along) + c.w / 2 > (side ? D : W) / 2 || i.y - c.h / 2 < 0.1 || i.y + c.h / 2 > H)
      return false
    if (!side && Math.abs(i.x - 0.16) < c.w / 2 + 2.8 && i.y + c.h / 2 > 1.76 && i.y - c.h / 2 < 4.63)
      return false
    return !items.some(
      (j) =>
        j.id !== i.id &&
        catalog[j.type].wall &&
        j.r === i.r &&
        Math.abs(along - (side ? j.z : j.x)) < (c.w + catalog[j.type].w) / 2 - 0.02 &&
        Math.abs(i.y - j.y) < (c.h + catalog[j.type].h) / 2 - 0.02
    )
  }
  if (
    Math.abs(i.x) + radius(i, 0) > W / 2 + 0.005 ||
    Math.abs(i.z) + radius(i, Math.PI / 2) > D / 2 + 0.005 ||
    i.y + c.h > H
  )
    return false
  if (i.y) {
    const owner = support(i, items)
    if (!owner) return false
    const p = local(i, owner),
      top = catalog[owner.type]
    if (top.round) {
      if (Math.hypot(p.x / top.w, p.z / top.d) > 0.36) return false
    } else if (
      Math.abs(p.x) + radius(i, angle(owner)) > top.w / 2 + 0.04 ||
      Math.abs(p.z) + radius(i, angle(owner) + Math.PI / 2) > top.d / 2 + 0.04
    )
      return false
  }
  return !items.some(
    (j) =>
      j.id !== i.id &&
      !catalog[j.type].wall &&
      !!catalog[j.type].rug === !!c.rug &&
      i.y === j.y &&
      overlaps(i, j)
  )
}
export const solids = (items) =>
  items.filter((i) => {
    const c = catalog[i.type]
    return !c.wall && !c.rug && !i.y && c.h > 0.48
  })
export function free(p, obstacles) {
  if (Math.abs(p.x) > W / 2 - 0.84 || Math.abs(p.z) > D / 2 - 0.84) return false
  for (const i of obstacles) {
    const c = catalog[i.type],
      q = local(p, i),
      margin = c.h < 1 ? 0.49 : 0.78
    if (
      c.round
        ? Math.hypot(q.x / c.w, q.z / c.d) < 0.5 + margin / c.w
        : Math.hypot(Math.max(0, Math.abs(q.x) - c.w / 2), Math.max(0, Math.abs(q.z) - c.d / 2)) < margin
    )
      return false
  }
  return true
}
export function clear(a, b, obs) {
  const n = Math.ceil(dist(a, b) / 0.08)
  for (let k = 1; k <= n; k++)
    if (!free({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }, obs)) return false
  return true
}
// Flood a small navigation grid. Only reachable cells can become destinations.
export function navigate(start, target, obs) {
  const step = 0.22,
    point = (x, z) => ({ x: x * step, z: z * step })
  if (free(start, obs) && clear(start, target, obs)) return [target]
  let seed,
    nearest = Infinity
  for (let x = -Math.floor(W / 2 / step); x <= W / 2 / step; x++)
    for (let z = -Math.floor(D / 2 / step); z <= D / 2 / step; z++) {
      const p = point(x, z),
        d = dist(p, start)
      if (d < nearest && free(p, obs)) {
        seed = { x, z, p }
        nearest = d
      }
    }
  if (!seed) return []
  const queue = [seed],
    seen = new Set([seed.x * 100 + seed.z])
  let best = seed
  for (const cell of queue) {
    if (dist(cell.p, target) < dist(best.p, target)) best = cell
    if (dist(best.p, target) < step * 0.72) break
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1]
    ]) {
      const x = cell.x + dx,
        z = cell.z + dz,
        key = x * 100 + z
      if (seen.has(key)) continue
      seen.add(key)
      const p = point(x, z)
      if (free(p, obs) && clear(cell.p, p, obs)) queue.push({ x, z, p, from: cell })
    }
  }
  const path = []
  for (let cell = best; cell; cell = cell.from) path.unshift(cell.p)
  if (free(target, obs) && clear(best.p, target, obs)) path.push(target)
  const smooth = []
  let prev = start
  while (path.length) {
    let n = path.length - 1
    while (n > 0 && !clear(prev, path[n], obs)) n--
    prev = path[n]
    smooth.push(prev)
    path.splice(0, n + 1)
  }
  return smooth
}
export const storageKey = 'bule.room.v1'
export function restore(s) {
  try {
    const data = JSON.parse(s)
    if (
      !data?.items?.every(
        (i) =>
          Object.hasOwn(catalog, i.type) &&
          typeof i.id === 'string' &&
          [i.x, i.z, i.r, i.y].every(Number.isFinite) &&
          Math.abs(i.x) <= W / 2 &&
          Math.abs(i.z) <= D / 2 &&
          i.y >= 0 &&
          i.y < H
      ) ||
      new Set(data.items.map((i) => i.id)).size !== data.items.length
    )
      return defaults()
    const out = defaults()
    out.items = data.items
    if (Array.isArray(data.stowed))
      out.stowed = data.stowed.filter(
        (i) =>
          catalog[i?.type]?.category === '圣诞' &&
          typeof i.id === 'string' &&
          [i.x, i.y, i.z, i.r].every(Number.isFinite) &&
          !data.items.some((j) => j.id === i.id)
      )
    for (const key of ['settings', 'camera', 'position'])
      for (const k in out[key]) {
        const v = data[key]?.[k]
        if (typeof v === typeof out[key][k] && (typeof v === 'boolean' || Number.isFinite(v)))
          out[key][k] = v
      }
    if (data.settings?.lights === false && data.settings.smartLights === undefined)
      out.settings.smartLights = false
    if (!Object.hasOwn(skies, data.settings?.weather))
      out.settings.weather = data.settings?.snow === false ? 'clear' : 'snow'
    else out.settings.weather = data.settings.weather
    if (
      !Number.isInteger(out.settings.fixedMinute) ||
      out.settings.fixedMinute < 0 ||
      out.settings.fixedMinute >= 1440
    )
      out.settings.fixedMinute = -1
    if (validTimer(data.timer)) out.timer = data.timer
    if (Array.isArray(data.journal))
      out.journal = data.journal
        .filter(
          (entry) =>
            Number.isSafeInteger(entry?.at) &&
            entry.at > 0 &&
            entry.at < 8640000000000000 - 28800000 &&
            typeof entry.text === 'string'
        )
        .slice(0, logLimit)
    if (!data.version) expand(out)
    return out
  } catch {
    return defaults()
  }
}

// Keep existing furniture and all attached tabletop objects in place.
function expand(data) {
  for (const i of [...data.items, ...(data.stowed || [])]) {
    if (!catalog[i.type].wall) continue
    if (i.r === 2) i.x = -W / 2 + 0.01
    else i.z = -D / 2 + 0.01
  }
  if (data.items.some((i) => i.type === 'bed' || i.id === 'starBed')) return
  const bed = defaults().items.find((i) => i.type === 'bed')
  function place() {
    if (!valid(bed, data.items) || !free(data.position, [bed])) return false
    data.items.push(bed)
    return true
  }
  if (place()) return
  for (const r of [0, 2])
    for (let x = 5.1; x >= -5.1; x -= 0.25)
      for (let z = 3.7; z >= -3.7; z -= 0.25) {
        Object.assign(bed, { x, z, r })
        if (place()) return
      }
}
