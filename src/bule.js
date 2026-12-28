import { greetings } from './festive.js'
import {
  interactions,
  studyPlace,
  activityDuration,
  arriveAction,
  chooseTarget,
  nextHabit,
  labelFor,
  weatherLine
} from './habits.js'
import { bedtime, climate } from './life.js'
import { gestures } from './gestures.js'
import * as T from 'three'
import { group, ball, ring, line, shadow, mesh, flat, batch } from './shapes.js'
import { openBook } from './models.js'
import { solids, free, navigate, dist, D, angle, world, clamp, children } from './layout.js'

// Cubic outline in the coordinate system of the supplied 142 x 152 portrait.
// Each latitude follows that contour and tapers smoothly to the front/back pole.
function cloud() {
  const profile = new T.CurvePath(),
    point = (x, y) => new T.Vector2((x - 70) * 0.0156, (76 - y) * 0.0156)
  let prev = point(61, 20)
  for (const [a, b, c, d, x, y] of [
    [73, 20, 78, 31, 85, 30],
    [109, 24, 124, 44, 119, 62],
    [117, 69, 130, 74, 129, 90],
    [128, 103, 120, 111, 108, 114],
    [103, 116, 106, 128, 89, 129],
    [79, 132, 72, 129, 63, 129],
    [48, 129, 31, 133, 22, 115],
    [16, 103, 25, 97, 18, 89],
    [4, 72, 12, 51, 30, 45],
    [40, 42, 35, 21, 61, 20]
  ]) {
    const end = point(x, y)
    profile.add(new T.CubicBezierCurve(prev, point(a, b), point(c, d), end))
    prev = end
  }
  const edge = profile.getSpacedPoints(160).slice(0, -1),
    v = [],
    indices = [],
    N = edge.length,
    M = 56
  for (let i = 0; i <= M; i++) {
    const t = (i / M) * Math.PI,
      r = Math.sin(t)
    for (let j = 0; j < N; j++) {
      const a = edge[j],
        length = a.length(),
        s = r * (1 + (0.845 / length - 1) * 0.86 * (1 - r * r * r))
      v.push(a.x * s, a.y * s, Math.cos(t) * 0.715)
      if (i < M) {
        const start = i * N + j,
          next = i * N + ((j + 1) % N)
        indices.push(start, next, start + N, next, next + N, start + N)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
function bow(p) {
  const bow = group(p, 0, -0.83, 0.298)
  const ink = '#18171c'
  for (const s of [-1, 1]) {
    const shape = new T.Shape()
    shape.moveTo(0, 0)
    shape.bezierCurveTo(0.028, 0.045, 0.303, 0.137, 0.353, 0.152)
    shape.bezierCurveTo(0.432, 0.187, 0.438, 0.136, 0.438, 0.052)
    shape.lineTo(0.436, -0.112)
    shape.bezierCurveTo(0.438, -0.19, 0.38, -0.165, 0.324, -0.146)
    shape.bezierCurveTo(0.24, -0.114, 0.063, -0.046, 0, -0.022)
    shape.closePath()
    const wing = mesh(
      bow,
      new T.ExtrudeGeometry(shape, {
        depth: 0.072,
        bevelThickness: 0.029,
        bevelSize: 0.024,
        bevelSegments: 5
      }),
      ink,
      0,
      0,
      0
    )
    wing.scale.x = s
  }
  ball(bow, ink, 0.081, 0.079, 0.076, 0, -0.005, 0.051)
  return bow
}
export function character() {
  const p = new T.Group(),
    body = group(p, 0, 0, 0)
  const white = new T.MeshStandardMaterial({
    color: '#f4f6ff',
    roughness: 0.58,
    emissive: 0xccdbff,
    emissiveIntensity: 0.42
  })
  const shape = mesh(body, cloud(), white, 0, 0, 0)
  shape.name = 'cloud'
  shape.receiveShadow = false
  shape.castShadow = false
  const eyes = [],
    happy = [],
    sleep = [],
    ink = flat('#15141a')
  for (const s of [-1, 1]) {
    const x = s * 0.19
    eyes.push(ball(body, ink, 0.087, 0.136, 0.056, x, 0.123, 0.7, 26))
    happy.push(
      line(
        body,
        ink,
        [
          [x - 0.059, 0.11, 0.73],
          [x, 0.175, 0.739],
          [x + 0.059, 0.11, 0.73]
        ],
        0.024
      )
    )
    sleep.push(
      line(
        body,
        ink,
        [
          [x - 0.065, 0.123, 0.73],
          [x, 0.099, 0.739],
          [x + 0.065, 0.123, 0.73]
        ],
        0.02
      )
    )
  }
  const lens = ring(body, ink, 0.196, 0.031, 0.19, 0.13, 0.765)
  const glass = ball(
    lens,
    new T.MeshPhysicalMaterial({
      color: 0xc7eaff,
      roughness: 0.13,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.118,
      depthWrite: false
    }),
    0.17,
    0.17,
    0.026,
    0,
    0,
    0,
    32
  )
  glass.name = 'monocle'
  const reflection = ball(
    lens,
    new T.MeshBasicMaterial({ color: 0xe7f6ff, transparent: true, depthWrite: false }),
    0.012,
    0.051,
    0.004,
    -0.07,
    0.085,
    0.032
  )
  reflection.name = 'reflection'
  reflection.rotation.z = -0.57
  line(
    body,
    ink,
    [
      [0.364, 0.039, 0.75],
      [0.406, -0.105, 0.69],
      [0.51, -0.212, 0.577],
      [0.636, -0.269, 0.456]
    ],
    0.024
  )
  ball(body, ink, 0.028, 0.028, 0.028, 0.636, -0.269, 0.456)
  const tie = bow(body)
  tie.traverse((o) => (o.castShadow = false))
  const book = group(p, 0, -0.583, 0.878)
  openBook(book)
  batch(book)
  book.name = 'heldBook'
  book.rotation.x = -1.2
  book.scale.setScalar(0.96)
  book.visible = false
  const blush = []
  for (const s of [-1, 1])
    blush.push(ball(body, flat('#ffb9b1'), 0.084, 0.035, 0.023, s * 0.294, -0.059, 0.682))
  const setExpression = (expression, blink, shy) => {
    eyes.forEach((eye) => {
      eye.visible = expression === 'open'
      eye.scale.y = 0.136 * blink
    })
    happy.forEach((eye) => (eye.visible = expression === 'happy'))
    sleep.forEach((eye) => (eye.visible = expression === 'sleep'))
    blush.forEach((o) => (o.visible = shy || expression === 'happy'))
    book.visible = expression === 'read'
    if (book.visible)
      eyes.forEach((o) => {
        o.visible = true
        o.scale.y = 0.116 * blink
      })
  }
  setExpression('open', 1)
  return { p, body, book, eyes, tie, lens, setExpression }
}
const between = (min, max) => min + Math.random() * (max - min)
export function companion(scene, data, feedback) {
  const rig = character(),
    { p } = rig,
    animate = gestures(rig, feedback.sound)
  scene.add(p)
  const shade = shadow(scene, 2.14, 1.67, 0, 0, 0.57, 0.048)
  p.traverse((o) => (o.castShadow = false))
  const look = { x: 0, y: 0 }
  let startled = 0,
    shiftAt = between(24, 46)
  let obs = [],
    path = [],
    spot = { ...data.position },
    state = '',
    after,
    autoArrival = false,
    wait,
    elapsed = 0,
    nextBlink = 2.4,
    heading = data.camera.yaw,
    edit = false,
    target = null,
    previous = '',
    clicks = 0,
    lastClick = -Infinity,
    awake = 0,
    deskHeading,
    borrowed,
    landing = false,
    nightSleep = false,
    travel = 0,
    lineSeed = 0
  function mood(name, delay = 6, auto = false) {
    state = name
    wait = delay
    elapsed = 0
    if (name === 'sleep') shiftAt = between(21, 52)
    feedback.prepare(name === 'drink' ? target?.id : undefined)
    const sky = climate(data.settings)
    let label = labelFor(name, sky)
    if (name === 'sleep') nightSleep = bedtime(sky)
    const line = weatherLine(name, sky, { seed: ++lineSeed, item: target?.type })
    if (line && !['focus', 'pause', 'celebrate'].includes(name)) feedback.say(line)
    const studying = name === 'study' || name === 'focus'
    const place =
      target?.type === 'chair' && (studying || name === 'pause')
        ? studyPlace(data.items, null, target)
        : null
    if (place) deskHeading = place.heading
    else if (target?.type === 'chair') deskHeading = angle(target)
    // One copy of the open book is visible. Leave all saved tabletop positions intact.
    const desk = place?.desk ?? (target?.type === 'desk' ? target : null)
    borrowed =
      studying && desk
        ? children(desk, data.items)
            .filter((i) => i.type === 'book')
            .sort((a, b) => dist(a, target) - dist(b, target))[0]
        : name === 'read' && target?.type === 'book'
          ? target
          : null
    feedback.holdBook(borrowed?.id)
    if (name === 'sleep' && target?.type !== 'bed') label = '正在熟睡'
    if (name === 'study' && target?.type !== 'chair') label = '正在自习'
    feedback.status(label)
    if (
      !Object.hasOwn(greetings, state) &&
      !['idle', 'edit', 'come', 'walk', 'focus', 'pause'].includes(state)
    )
      feedback.log(label, undefined, auto)
    if (name === 'happy') feedback.particles()
  }
  function reconcile() {
    obs = solids(data.items)
    if (!free(spot, obs)) {
      const dest = navigate(spot, spot, obs)[0]
      if (dest) spot = { ...dest }
    }
    path = []
    target = null
    mood(edit ? 'edit' : 'idle')
    Object.assign(data.position, spot)
  }
  function arrive(action, auto = false) {
    if (action === 'study' || action === 'focus') {
      rig.book.userData.nextNote = between(10, 22)
      rig.book.userData.noteUntil = 0
    }
    if (action === 'rest' && data.timer?.kind === 'break')
      return mood('rest', data.settings.auto ? between(12, 25) : Infinity)
    previous = action
    mood(action, feedback.shared() ? Infinity : activityDuration(action), auto)
  }
  function go(dest, action = arriveAction(), auto = false) {
    if (!auto && state === 'sleep') awake = 75
    target = dest.type ? dest : null
    landing = dist(p.position, spot) > 0.12
    path = navigate(spot, dest, obs)
    if (!path.length) {
      arrive(action, auto)
      return
    }
    autoArrival = auto
    after = action
    mood(auto ? 'walk' : 'come')
    if (!auto) feedback.marker(path.at(-1))
  }
  function act(action, item = null, auto = false) {
    if (!auto && ['sleep', 'rest'].includes(state) && action !== 'sleep') awake = 75
    if (action === 'happy') {
      const now = performance.now()
      clicks = now - lastClick < 1050 ? clicks + 1 : 1
      lastClick = now
      if (state === 'sleep') action = 'wake'
      else if (clicks >= 3) action = 'shy'
    }
    if (action === 'wake' && !auto) awake = 75
    // Stay on the pillow briefly while the covers settle, before floating down.
    if (action === 'wake' && state === 'sleep' && target?.type === 'bed') return arrive(action, auto)
    if (['pause', 'focus'].includes(action) && ['pause', 'focus'].includes(state))
      return arrive(action, auto)
    ;({ action, item } = chooseTarget(data, action, item, auto))
    if (item) return go(item, action, auto)
    target = null
    path = []
    arrive(action, auto)
  }
  function wander() {
    const { action, dest } = nextHabit(climate(data.settings), previous, awake > 0, spot, data.items)
    if (!dest) return act(action, null, true)
    previous = 'walk'
    feedback.log('在小屋里散步', undefined, true)
    go(dest, 'idle', true)
  }
  function tick(dt, time, camera) {
    elapsed += dt
    wait -= dt
    startled = Math.max(0, startled - dt)
    awake -= dt
    nextBlink -= dt
    if (nextBlink < -0.21) nextBlink = between(2.5, 5.6)
    let facing = camera.yaw,
      advanceFactor = 1
    if (path.length) {
      const dest = path[0],
        d = dist(spot, dest)
      // Turn along each leg of the route, independently of the camera. If leaving
      // a seat, face the landing point first, then turn onto the ground route.
      if (landing && dist(p.position, spot) < 0.09) landing = false
      const from = landing ? p.position : spot,
        to = landing ? spot : dest
      if (dist(from, to) > 0.0001) facing = Math.atan2(to.x - from.x, to.z - from.z)
      advanceFactor = clamp((Math.cos(facing - heading) - 0.75) / 0.22, 0, 1)
      const v = landing
        ? 0
        : advanceFactor *
          dt *
          (state === 'come' ? 2.72 : 1.28) *
          Math.min(1, 0.24 + elapsed * 3, path.length === 1 ? 0.32 + d * 2 : 1)
      if (d > 0) {
        spot.x += (dest.x - spot.x) * Math.min(1, v / d)
        spot.z += (dest.z - spot.z) * Math.min(1, v / d)
      }
      if (d <= v + 0.0001) path.shift()
      Object.assign(data.position, spot)
      if (!path.length) {
        arrive(after, autoArrival)
        feedback.arrive(autoArrival)
      }
    } else if (!feedback.shared() && !edit && wait <= 0 && !feedback.hold?.(state)) {
      if (state === 'sleep') act('wake', null, true)
      else if (state !== 'idle') {
        target = null
        mood('idle', between(4, 10))
      } else if (data.settings.auto) wander()
    }
    if ((state === 'focus' || state === 'study') && elapsed >= rig.book.userData.nextNote) {
      rig.book.userData.noteUntil = elapsed + between(5, 10)
      rig.book.userData.nextNote = elapsed + between(28, 52)
      if (state === 'study') feedback.log('在书桌前写笔记', undefined, true)
    }
    const sleeping = state === 'sleep' || state === 'rest',
      rising = state === 'wake' && target?.type === 'bed' && elapsed < 0.4,
      study = ['focus', 'study', 'pause'].includes(state)
    const seat =
      target &&
      !path.length &&
      (rising || (study && target.type === 'chair') || (sleeping && ['bed', 'sofa'].includes(target.type)))
    const bed = seat && target.type === 'bed',
      breath = Math.sin(time * 1.45),
      chair = seat && target.type === 'chair'
    // Keep the navigator on free ground. Only the rendered body flies up onto the furniture.
    let anchor = spot,
      ground = 0.048,
      scale = 1,
      pitch = path.length ? 0.08 : -camera.pitch * 0.92,
      roll = 0.044 * Math.sin(time * 1.94)
    let y =
      (sleeping ? 1.07 : 1.395) + (sleeping ? 0.046 : 0.085) * Math.sin(time * (sleeping ? 1.58 : 2.52))
    if (seat) {
      anchor = world({ x: 0, z: bed ? -0.65 : chair ? 0.138 : 0.222 }, target)
      ground = bed ? 0.906 : chair ? 1.004 : 0.84
      scale = bed ? 0.85 : chair ? 0.798 : 0.87
      facing = angle(target)
      if (chair) {
        facing = deskHeading
        const glance = Math.max(0, Math.sin(elapsed * 0.43 - 1.5)) ** 6
        facing += 0.55 + 0.29 * glance
        if (state === 'pause') facing += 0.47
      }
      if (bed) {
        pitch = rising ? -0.36 : -0.94
        if (elapsed > shiftAt + 5) shiftAt = elapsed + between(32, 88)
        const turn = data.settings.motion
          ? Math.sin(Math.PI * clamp((elapsed - shiftAt) / 5, 0, 1)) ** 2
          : 0
        roll = rising ? 0 : -0.08 + 0.104 * turn
        pitch += turn * 0.056
        y = rising ? 1.94 : 1.32 + 0.012 * breath
      } else {
        pitch = chair ? 0.087 + 0.057 * Math.sin(time * 1.9) : -0.42
        roll = chair ? 0.04 * Math.sin(time * 1.17) : -0.29
        y = ground + (chair ? 0.704 : 0.67) + 0.018 * Math.sin(time * 1.53)
      }
    } else if (state === 'watch') {
      anchor = { x: 0.2, z: -D / 2 + 1.33 }
      y = 2.63 + 0.095 * Math.sin(time * 1.9)
      facing = Math.PI + 0.44 * Math.sin(time * 0.84)
      pitch = -0.26
    } else if (['spin', 'water'].includes(state) && target) {
      const direction = Math.atan2(target.x - spot.x, target.z - spot.z)
      const offset = state === 'water' ? 1.66 : 1.18
      anchor = { x: target.x - offset * Math.sin(direction), z: target.z - offset * Math.cos(direction) }
      y = target.y + (state === 'spin' ? 0.63 : 1.48)
      facing = direction
      pitch = 0.14
      if (state === 'spin') feedback.spin(target.id, dt * 5 * Math.exp(-elapsed * 0.45))
    } else if (Object.hasOwn(greetings, state)) {
      const beat = Math.sin(elapsed * 3.5)
      roll += beat * (state === 'stars' ? 0.18 : 0.08)
      if (state === 'lantern') pitch += 0.28 * Math.max(0, Math.sin(elapsed * 3.5))
      if (state === 'welcome' || state === 'stars') y += 0.27 * Math.abs(beat)
      if (state === 'present' || state === 'moon') pitch += 0.14 * Math.sin(elapsed * 2.7)
    } else if (state === 'celebrate') {
      const beat = clamp((elapsed - 0.32) / 2.48, 0, 1)
      y += 0.24 + 0.68 * Math.abs(Math.sin(beat * 3 * Math.PI))
      roll += 0.23 * Math.sin(beat * 6 * Math.PI)
    } else if (state === 'happy') {
      y += 0.309 * Math.abs(Math.sin(elapsed * 5.12))
      roll += 0.12 * Math.sin(elapsed * 8)
    } else if (state === 'shy') {
      pitch += 0.37
      roll += 0.19 * Math.sin(elapsed * 6)
      y -= 0.18
    } else if (state === 'read' || study) pitch += 0.325
    else if (state === 'yawn') pitch -= 0.32 * Math.sin(elapsed)
    const delta = facing - heading,
      ease = 1 - Math.exp(-dt * 5)
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    heading += path.length ? clamp(turn, -dt * 10, dt * 10) : turn * ease
    const gap = dist(p.position, anchor)
    // Wait for BULE to reach the pillow before drawing up the covers.
    feedback.bedding(bed && sleeping && gap < 0.32 ? target.id : null, dt, breath)
    const glide =
      path.length && !landing ? 1 : Math.min(1, (dt * 4.8 * advanceFactor) / Math.max(0.92, gap))
    p.position.x += (anchor.x - p.position.x) * glide
    p.position.z += (anchor.z - p.position.z) * glide
    travel += (Math.min(1, gap * 0.93) - travel) * ease
    p.position.y += (y + travel * 0.99 - p.position.y) * ease
    p.rotation.set(
      p.rotation.x + (pitch - p.rotation.x) * ease,
      heading,
      p.rotation.z + (roll - p.rotation.z) * ease,
      'YXZ'
    )
    p.scale.setScalar(p.scale.x + (scale - p.scale.x) * ease)
    shade.position.set(p.position.x, ground, p.position.z)
    shade.material.opacity = clamp(0.62 - (p.position.y - ground - 1) * 0.21, 0.07, 0.65)
    animate(
      state,
      elapsed,
      time,
      Math.min(1, 0.032 + Math.abs(nextBlink + 0.098) * 10),
      look,
      dt,
      borrowed,
      target
    )
    if (startled > 0) rig.body.scale.y *= 1 - 0.102 * Math.sin((Math.PI * startled) / 0.7)
  }
  reconcile()
  p.position.set(spot.x, 1.39, spot.z)
  p.rotation.set(-data.camera.pitch * 0.92, heading, 0, 'YXZ')
  return {
    p,
    startle() {
      if (!data.timer && state !== 'sleep' && data.settings.motion) startled = 0.7
    },
    tick,
    go(dest) {
      if (feedback.shared()) return feedback.command({ op: 'act', action: 'come', dest })
      go(dest)
    },
    act(action, item) {
      if (feedback.shared()) return feedback.command({ op: 'act', action, item: item?.id })
      act(action, item)
    },
    follow(event, restore = false) {
      const { action, auto, dest } = event
      let item = data.items.find((i) => i.id === event.item)
      if (action === 'idle') return reconcile()
      if (dest) return go(dest, action === 'come' ? event.after || 'idle' : 'idle', auto)
      if (action === 'wake' && state === 'sleep') return arrive('wake')
      const plan = chooseTarget(data, action, item, auto)
      if (restore && plan.item) {
        target = plan.item
        path = []
        const end = navigate(spot, target, obs).at(-1)
        if (end) Object.assign(spot, end)
        return arrive(plan.action)
      }
      if (action === 'happy' || action === 'shy') {
        target = null
        path = []
        return arrive(action, auto)
      }
      act(plan.action, plan.item, auto)
    },
    look,
    reconcile,
    interact(item) {
      if (state === 'sleep' && item.type === 'bed' && item.id === target?.id) return this.act('wake')
      this.act(interactions[item.type] || 'visit', item)
    },
    setEdit(value) {
      edit = value
      reconcile()
    },
    onTimeChange(sky) {
      if (!feedback.shared() && !feedback.hold?.(state) && state === 'sleep' && nightSleep && !bedtime(sky))
        act('wake', null, true)
    },
    get target() {
      return target
    },
    get intent() {
      return path.length ? after : state
    },
    get studyPlace() {
      return (target?.type === 'chair' && studyPlace(data.items, null, target)) || studyPlace(data.items)
    },
    get state() {
      return state
    },
    get path() {
      return path
    },
    get pos() {
      return spot
    },
    reset() {
      spot = { ...data.position }
      heading = data.camera.yaw
      awake = 0
      previous = ''
      reconcile()
    }
  }
}
