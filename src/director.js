import { angle, initialCamera, world, catalog, clamp } from './layout.js'

export const shots = {
  wide: '小屋全景',
  sofa: '沙发与书桌',
  desk: '桌边维港',
  bed: '星星被',
  tree: '圣诞树',
  cup: '热可可',
  read: '翻书时光',
  watch: '窗边背影',
  glass: '维港窗景'
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const wide = { ...initialCamera, cx: 0, cy: 2.24, cz: 0, detail: 0, span: 16.3, vertical: 12.2 }
// A shot is expressed as a world-space aim point and a minimum field of view.
// Keep cameras outside the house and test foreground silhouettes along the view ray.
function frame(p, y, yaw, pitch, span, vertical) {
  return { ...wide, cx: p.x, cy: y, cz: p.z, yaw, pitch, span, vertical, detail: 1 }
}
export function clearSight(pose, items, ignore) {
  const { yaw, pitch, cx, cy, cz } = pose
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw)
  return items.every((item) => {
    if (ignore === item || catalog[item.type].wall || catalog[item.type].rug) return true
    const { w, d, h } = catalog[item.type]
    const along = (item.x - cx) * dx + (item.z - cz) * dz
    const side = (item.x - cx) * dz - (item.z - cz) * dx
    const radius = 0.47 * Math.hypot(w, d)
    return (
      along < 0.31 ||
      Math.abs(side) > radius + 0.24 ||
      item.y + h < cy + Math.max(0, along - radius) * Math.tan(pitch) - 0.25
    )
  })
}
function safe(pose, items, subject) {
  for (const lift of [0, 0.2, 0.39])
    for (const offset of [0, 0.29, -0.29, 0.57, -0.57, 1, -1]) {
      const test = {
        ...pose,
        yaw: clamp(pose.yaw + offset, 0.035, 1.46),
        pitch: Math.min(0.98, pose.pitch + lift)
      }
      if (clearSight(test, items, subject)) return test
    }
  return { ...pose, pitch: 1.04, yaw: 0.38 }
}
export function compose(key, bule, items, study = false) {
  const target = bule.target
  const item = (type) => (target?.type === type ? target : items.find((i) => i.type === type))
  const bed = item('bed'),
    desk = item('desk'),
    tree = item('tree'),
    mug = item('mug')
  const pair = bule.studyPlace
  const seated = ['study', 'pause', 'focus'].includes(bule.intent)
  const p = bule.p.position
  switch (key) {
    case 'bed':
      if (bed) {
        const foot = angle(bed)
        const yaw = Math.atan2(Math.sin(foot + 0.44), Math.cos(foot + 0.44))
        return safe(
          frame(world({ x: 0, z: -0.24 }, bed), 1.22, clamp(yaw, 0.06, 1.43), 0.64, 4.15, 3.95),
          items,
          bed
        )
      }
      break
    case 'read':
      if ((seated || study) && pair) {
        const yaw = pair.heading + 1.81
        const a = Math.atan2(Math.sin(yaw), Math.cos(yaw))
        const center = {
          x: pair.chair.x * 0.68 + pair.desk.x * 0.32,
          z: pair.chair.z * 0.68 + pair.desk.z * 0.32
        }
        return safe(frame(center, 1.92, clamp(a, 0.045, 1.4), 0.52, 4.45, 3.92), items, pair.desk)
      }
      return safe(frame(p, Math.max(1.33, p.y - 0.09), 0.51, 0.37, 3.95, 3.65), items)
    case 'cup':
      if (bule.intent === 'drink')
        return safe(frame(bule.path.length ? bule.path.at(-1) : p, 1.33, 0.38, 0.35, 4.2, 3.55), items)
      if (mug) return safe(frame(mug, mug.y + 0.5, 0.42, 0.37, 3.7, 2.9), items, mug)
      break
    case 'watch':
      return safe(frame({ x: 0.2, z: -4.04 }, 2.88, 0.18, 0.218, 5.97, 4.35), items)
    case 'glass':
      return safe(frame({ x: 0.16, z: -4.4 }, 3.32, 0.097, 0.325, 5.19, 3.06), items)
    case 'desk':
      if (desk)
        return safe(
          frame({ x: desk.x * 0.44, z: desk.z * 0.47 - 2.46 }, 2.17, 0.15, 0.29, 10.74, 7.38),
          items,
          desk
        )
      break
    case 'sofa':
      if (desk) {
        const couch = item('sofa')
        const center = {
          x: desk.x * 0.63 + (couch?.x ?? 0) * 0.37,
          z: desk.z * 0.62 + (couch?.z ?? -3) * 0.38
        }
        return safe(frame(center, 1.65, 1.14, 0.43, 9.49, 7.33), items, desk)
      }
      break
    case 'tree':
      if (tree)
        return safe(
          frame({ x: tree.x * 0.66, z: tree.z * 0.86 - 0.5 }, 2.08, 0.22, 0.27, 7.52, 5.44),
          items,
          tree
        )
      break
  }
  return { ...wide }
}
function subject(bule) {
  const intent = bule.intent
  if (['study', 'pause', 'focus', 'read'].includes(intent)) return 'read'
  if (intent === 'sleep') return 'bed'
  if (intent === 'watch') return 'watch'
  if (intent === 'drink') return 'cup'
  if (bule.path.length) return 'wide'
}
export function director(mode, prefs, bule, data, previous) {
  const pose = { ...(previous ?? wide) }
  let revision = 0
  let layout = data.items
  let from = { ...pose },
    to = pose,
    duration = 0,
    elapsed = 0,
    age = 0,
    key = '',
    locked = false,
    pending,
    stable = 0,
    next = 0,
    manual = false
  function change(name, seconds = 8 + Math.random() * 7) {
    key = name
    from = { ...pose }
    to = compose(key, bule, data.items, mode === 'study')
    elapsed = 0
    duration = seconds
    next = age + (prefs.interval ? prefs.interval * 60 : 120 + Math.random() * 180)
  }
  function choose() {
    if (mode === 'room') return 'wide'
    if (mode === 'night') return 'bed'
    if (mode === 'study') return data.timer?.kind === 'break' ? 'wide' : 'read'
    if (!prefs.motion) return 'wide'
    const detail = subject(bule)
    if (detail) return detail
    const choices = ['wide', 'sofa', 'desk', 'glass', 'cup', 'bed']
    if (data.items.some((i) => i.type === 'tree')) choices.push('tree')
    return pick(choices.filter((n) => n !== key))
  }
  change(choose(), mode === 'cinema' ? 9 : mode === 'night' ? 8 : mode === 'study' ? 4 : previous ? 5 : 0)
  function tick(dt) {
    if (locked) return
    if (layout !== data.items) {
      layout = data.items
      change(key)
    }
    age += dt
    const suggestion = mode === 'cinema' ? subject(bule) : choose()
    if (suggestion !== pending) {
      pending = suggestion
      stable = 0
    }
    stable += dt
    if (mode === 'study' && suggestion !== key) change(suggestion, 4)
    if (mode === 'cinema' && prefs.motion) {
      if (age > next) {
        manual = false
        const name = choose()
        if (name === key) {
          change(name)
          to.yaw = clamp(to.yaw + 0.095, 0.06, 1.46)
          to.span *= 1.08
          to.vertical *= 1.08
        } else change(name)
      } else if (
        !manual &&
        suggestion &&
        suggestion !== key &&
        stable > 1.4 &&
        elapsed > duration + (['bed', 'wide'].includes(suggestion) || data.timer ? 5 : 42)
      )
        change(suggestion, 8.5)
    }
    const changing =
      elapsed < duration || (mode === 'room' && prefs.drift) || (mode === 'cinema' && prefs.motion)
    elapsed += dt
    if (!changing && dt > 0) return
    const u = duration ? Math.min(1, elapsed / duration) : 1
    const a = u * u * u * (10 + u * (-15 + 6 * u))
    for (const k in to) pose[k] = from[k] + (to[k] - from[k]) * a
    if (mode === 'room' && prefs.drift) pose.yaw += 0.042 * Math.sin(age * 0.032)
    if (mode === 'cinema' && prefs.motion) {
      const drift = Math.sin(Math.max(0, elapsed - duration) * 0.026)
      pose.yaw += 0.034 * drift
      pose.vertical *= 1 - 0.028 * drift
      pose.span *= 1 - 0.028 * drift
      pose.cx += 0.063 * drift
    }
    revision++
  }
  tick(0)
  return {
    tick,
    mode,
    pose,
    get revision() {
      return revision
    },
    select(name) {
      manual = true
      locked = false
      change(name, 8)
    },
    get shot() {
      return key
    },
    get locked() {
      return locked
    },
    lock() {
      locked = !locked
    }
  }
}
