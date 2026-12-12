import { festiveProps, greetings } from './festive.js'
import { group, box, ball, cyl, ring, line, flat } from './shapes.js'
import { model } from './models.js'
import { Quaternion, Vector3 } from 'three'
import { angle, clamp } from './layout.js'

// Local coordinates allow the book, cup and watering can to follow the cloud as it turns.
export function gestures({ p, body, book, eyes, tie, lens, setExpression }, sound) {
  const festive = festiveProps(p)
  const cup = model('mug')
  p.add(cup)
  cup.scale.setScalar(1.48)
  const steam = []
  cup.traverse((o) => {
    if (o.name === 'steam') steam.push(o)
    else if (o.userData.skip) o.visible = false
  })
  const page = group(book, 0, 0.132, 0)
  box(page, '#fff8e6', 0.49, 0.012, 0.6, 0.25, 0, 0, 0)
  for (let i = 0; i < 5; i++) box(page, '#956849', 0.31, 0.015, 0.012, 0.24, 0, -0.18 + i * 0.072, 0)
  const pencil = group(book)
  cyl(pencil, '#edab43', 0.034, 0.034, 0.58, 0, 0.37, 0, 8)
  cyl(pencil, '#ffdcac', 0.034, 0.004, 0.079, 0, 0.04, 0, 8)
  cyl(pencil, '#202143', 0.011, 0.002, 0.031, 0, 0.01, 0, 8)
  cyl(pencil, '#ef8b85', 0.035, 0.035, 0.073, 0, 0.69, 0, 8)
  cyl(pencil, '#fed98d', 0.038, 0.038, 0.046, 0, 0.64, 0, 8)
  const can = group(p, 0.13, -0.36, 1)
  const jade = '#59c6bc'
  cyl(can, jade, 0.23, 0.25, 0.39, 0, 0, 0)
  ring(can, '#ffda83', 0.232, 0.024, 0, 0.19, 0, true)
  ring(can, jade, 0.165, 0.036, 0, 0.018, -0.26).rotation.y = Math.PI / 2
  line(
    can,
    jade,
    [
      [0, -0.1, 0.16],
      [0, 0.04, 0.38],
      [0, 0.14, 0.56]
    ],
    0.057
  )
  const drops = Array.from({ length: 6 }, () => ball(p, flat('#a2ebff'), 0.028, 0.058, 0.028, 0, 0, 0))
  const mouth = ball(body, flat('#523949'), 0.066, 0.08, 0.035, 0, -0.13, 0.711)
  const paws = [-1, 1].map((s) => ball(body, '#f3f4ff', 0.149, 0.128, 0.128, s * 0.32, -0.37, 0.85))
  let wasTurning = false,
    stroke = 0,
    inhaling = false
  let lookX = 0,
    lookY = 0
  const start = new Vector3(),
    orient = new Quaternion(),
    resting = new Quaternion(),
    up = new Vector3(0, 1, 0)
  return (state, t, time, blink, look, dt, borrowed, target) => {
    const cheering = state === 'celebrate'
    const studying = ['read', 'study', 'focus'].includes(state)
    const sleeping = ['sleep', 'rest'].includes(state)
    const shy = state === 'shy',
      drink = state === 'drink',
      water = state === 'water'
    const stretch = state === 'stretch' || state === 'wake',
      yawn = state === 'yawn'
    const pulse = Math.sin(Math.PI * clamp(t / 3, 0, 1))
    const sip = Math.max(0, Math.sin(t * 1.64 - 1))
    if (t < dt * 1.1 || !book.userData.flipAt) book.userData.flipAt = 3.8 + Math.random() * 3
    const turn = t - book.userData.flipAt
    if (turn > 1.15) book.userData.flipAt = t + 6 + Math.random() * 8
    const writing = (state === 'study' || state === 'focus') && t < book.userData.noteUntil
    const turning = studying && !writing && turn > 0 && turn < 1.15
    if (turning && !wasTurning) sound?.('page')
    wasTurning = turning
    stroke -= dt
    if (writing && stroke <= 0) {
      sound?.('pencil')
      stroke = 0.51 + Math.random() * 0.26
    }
    const inhale = state === 'sleep' && Math.sin(time * 1.45) > 0
    if (inhale && !inhaling) sound?.('breath')
    inhaling = inhale
    pencil.visible = writing
    pencil.position.set(
      0.11 + (t % 1.65) * 0.17,
      0.14,
      -0.14 + 0.051 * (Math.floor(t / 1.65) % 5) + 0.024 * Math.sin(t * 24)
    )
    pencil.rotation.set(0.32, 0, -0.48 + 0.11 * Math.sin(t * 13))
    const reach =
      state === 'focus' && !writing && t % 113 > 109 ? Math.sin((((t % 113) - 109) * Math.PI) / 4) : 0
    const adjust = !writing && t % 18 > 15 && studying
    const nudge = adjust ? Math.sin((Math.PI * ((t % 18) - 15)) / 3) : 0
    const breathe = Math.sin(time * (sleeping ? 1.45 : 2.52))
    body.scale.y = 1 + (sleeping ? 0.038 : 0.014) * breathe + (stretch ? 0.15 : 0) * pulse
    body.scale.y += reach * 0.08
    body.scale.x = 1 - (stretch ? 0.08 : 0) * pulse
    tie.rotation.z = 0.046 * Math.sin(time * 3) + 0.21 * nudge
    lens.position.y = 0.13 + 0.058 * nudge
    mouth.visible = yawn || drink
    mouth.scale.y = yawn ? 0.018 + 0.11 * pulse : 0.023
    mouth.scale.x = drink ? 0.03 : 0.067
    const track = state === 'idle' || state === 'visit'
    lookX += ((track ? look.x : 0) - lookX) * Math.min(1, dt * 8)
    lookY += ((track ? look.y : 0) - lookY) * Math.min(1, dt * 8)
    eyes.forEach((eye, i) => {
      eye.position.x = (i ? 1 : -1) * 0.19 + lookX * 0.05
      eye.position.y = 0.123 + lookY * 0.045 - (studying ? 0.035 : 0)
    })
    setExpression(
      sleeping || yawn || shy
        ? 'sleep'
        : state === 'happy' ||
            cheering ||
            (Object.hasOwn(greetings, state) && t < 1.65) ||
            stretch ||
            (sip > 0.8 && drink)
          ? 'happy'
          : studying
            ? 'read'
            : 'open',
      blink,
      shy
    )
    const seated = state === 'study' || state === 'focus'
    book.position.set(0, seated ? -0.36 : -0.545, seated ? 0.878 : 0.944)
    book.rotation.set((seated ? -0.37 : -1.2) + 0.041 * Math.sin(time * 2), 0, 0)
    book.scale.setScalar(0.96)
    if (borrowed && t < 0.92) {
      // Interpolate in BULE's local frame even as the chair and camera come into view.
      const u = clamp((t - 0.3) / 0.62, 0, 1)
      const lift = u * u * (3 - 2 * u)
      p.worldToLocal(start.set(borrowed.x, borrowed.y, borrowed.z))
      p.getWorldQuaternion(orient)
        .invert()
        .multiply(resting.setFromAxisAngle(up, angle(borrowed)))
      book.position.lerp(start, 1 - lift)
      book.position.y += 0.22 * Math.sin(Math.PI * u)
      book.quaternion.slerp(orient, 1 - lift)
      book.scale.setScalar((1 - lift) / p.scale.x + 0.96 * lift)
    }
    page.visible = turning
    page.rotation.z = 0.08 + clamp(turn / 1.15, 0, 1) * 2.98
    cup.visible = drink
    cup.position.set(0, -0.65 + sip * 0.154, 0.963 + sip * 0.095)
    cup.rotation.set(-0.43 * sip, 0, 0)
    cup.scale.setScalar(1.48)
    if (drink && target?.type === 'mug') {
      const u = clamp(Math.min(t, 8 - t) / 0.82, 0, 1)
      const lift = u * u * (3 - 2 * u)
      p.worldToLocal(start.set(target.x, target.y, target.z))
      p.getWorldQuaternion(orient)
        .invert()
        .multiply(resting.setFromAxisAngle(up, angle(target)))
      cup.position.lerp(start, 1 - lift)
      cup.position.y += 0.23 * Math.sin(Math.PI * lift)
      cup.quaternion.slerp(orient, 1 - lift)
      cup.scale.setScalar((1 - lift) / p.scale.x + 1.48 * lift)
    }
    for (const [j, mist] of steam.entries()) {
      const k = (time * 0.55 + j * 0.25) % 1
      mist.scale.set(0.012 + 0.019 * k, 0.042 + 0.03 * k, 0.018 + 0.011 * k)
      mist.position.set(0.07 * Math.sin(4 * k + j) - 0.09 * k, 0.35 + k * 0.47, 0.13 * k)
      mist.material.opacity = 0.32 * Math.sin(k * Math.PI)
    }
    can.visible = water
    can.rotation.x = 0.38 + 0.44 * Math.sin(t * 1.64)
    drops.forEach((drop, i) => {
      const k = (i / 6 + time * 1.65) % 1
      drop.visible = water && can.rotation.x > 0.24
      drop.position.set(
        0.13 + 0.045 * Math.sin(i * 2),
        -0.24 - Math.sin(can.rotation.x) * 0.56 - k * k * 0.81,
        1.51 + 0.18 * k
      )
    })
    paws.forEach((paw, i) => {
      const side = i ? 1 : -1
      paw.visible = cheering || drink || shy || stretch || water || studying
      if (drink) {
        paw.position.copy(cup.position)
        paw.position.x += side * 0.29
        paw.position.y += 0.23
      } else if (writing && i === 1) {
        paw.position.copy(pencil.position)
        paw.position.x += 0.13
        paw.position.y += 0.24
        paw.position.z += 0.09
        paw.position.multiplyScalar(book.scale.x).applyEuler(book.rotation).add(book.position)
      } else if (reach) {
        paw.position.set(side * (0.462 + 0.35 * reach), -0.34 + reach, 0.837 - 0.21 * reach)
      } else if (cheering) {
        const wave = Math.sin(t * 8 + side * 0.45)
        paw.position.set(side * (0.9 - 0.08 * wave), 0.26 + 0.28 * wave, 0.55)
      } else if (shy) paw.position.set(side * 0.29, 0.01 + 0.03 * breathe, 0.794)
      else if (stretch) paw.position.set(side * (0.71 + 0.25 * pulse), -0.28 + 0.95 * pulse, 0.28)
      else if (studying)
        paw.position.set(
          side * (0.462 - i * 0.194 * nudge),
          (seated ? -0.34 : -0.46) + i * 0.48 * nudge,
          seated ? 0.837 : 1.005
        )
      else paw.position.set(side * 0.291 + (water ? 0.13 : 0), -0.38 + (drink ? sip * 0.14 : 0), 0.975)
    })
    festive(state, t, paws)
  }
}
