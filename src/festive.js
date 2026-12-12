import { group, box, ball, cyl, ring, star3, flat, batch } from './shapes.js'
import { clamp } from './layout.js'

import { greetings } from './habits.js'
const gold = '#ffc05d',
  red = '#d34539'
export function festiveProps(p) {
  const lantern = group(p),
    present = group(p),
    moon = group(p),
    stars = group(p)
  const props = { lantern, present, moon, stars }
  for (const [name, prop] of Object.entries(props)) {
    prop.name = name
    prop.visible = false
  }

  // Pendulum origin at the handle.
  ring(lantern, gold, 0.13, 0.016, 0, -0.11, 0)
  ball(lantern, red, 0.335, 0.296, 0.33, 0, -0.49, 0)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    ball(lantern, '#fa603a', 0.134, 0.265, 0.132, Math.cos(a) * 0.233, -0.49, Math.sin(a) * 0.233)
  }
  for (const y of [-0.22, -0.755]) cyl(lantern, gold, 0.17, 0.17, 0.066, 0, y, 0)
  cyl(lantern, red, 0.037, 0.086, 0.24, 0, -0.925, 0)
  star3(lantern, flat('#fff2ab'), 0.138, 0, -0.49, 0.374, 4)
  batch(lantern)

  box(present, '#cc3945', 0.78, 0.51, 0.61, 0, 0, 0, 0.054)
  box(present, '#f25d55', 0.82, 0.145, 0.66, 0, 0.21, 0, 0.036)
  box(present, gold, 0.107, 0.55, 0.68, 0, 0.016, 0, 0.013)
  box(present, gold, 0.83, 0.555, 0.106, 0, 0.016, 0, 0.012)
  for (const side of [-1, 1]) {
    const loop = ring(present, gold, 0.135, 0.035, 0.132 * side, 0.37, 0)
    loop.scale.y = 0.52
    loop.rotation.z = side * 0.45
  }
  batch(present)
  ball(moon, flat('#fff1b8'), 0.345, 0.345, 0.345, 0, 0, 0)
  for (const [x, y, r] of [
    [-0.14, 0.1, 0.068],
    [-0.19, -0.04, 0.033],
    [0.09, -0.15, 0.055]
  ])
    ball(moon, flat('#f6d794'), r, r, 0.025, x, y, Math.sqrt(0.34 ** 2 - x * x - y * y))
  for (let k = 0; k < 9; k++)
    star3(stars, flat(k % 2 ? '#ffd074' : '#fff6cb'), k % 3 === 0 ? 0.135 : 0.084, 0, 0, 0, 4)
  return (state, t, paws) => {
    for (const [name, prop] of Object.entries(props)) prop.visible = state === name
    if (!Object.hasOwn(greetings, state)) return
    const lift = Math.sin((Math.PI / 2) * clamp(Math.min(t, 5.6 - t) / 0.68, 0, 1))
    const bounce = Math.sin(t * 3.5)
    if (state === 'welcome') {
      paws[1].visible = true
      paws[1].position.set(0.82 + 0.118 * Math.sin(t * 8), 0.13 + 0.42 * lift, 0.49)
    } else if (state === 'lantern') {
      paws[1].visible = true
      paws[1].position.set(0.87, 0.13 + 0.36 * lift + 0.08 * bounce, 0.52)
      lantern.position.copy(paws[1].position)
      lantern.rotation.z = 0.32 * Math.sin(t * 3.5 - 0.8)
    } else if (state === 'stars') {
      const progress = clamp(t / 1.1, 0, 1)
      stars.children.forEach((star, i) => {
        const a = (i * 2 * Math.PI) / 9 + t * 1.32,
          r = (1.13 + 0.19 * Math.sin(i * 7 + t * 4)) * progress
        star.position.set(r * Math.cos(a), r * Math.sin(a) + 0.12, 0.44 + 0.21 * Math.sin(a * 2))
        star.rotation.z = t * 2 + i
        star.scale.setScalar(lift * (1 + 0.32 * Math.sin(t * 6 + i)))
      })
      paws.forEach((paw, i) => {
        paw.visible = true
        paw.position.set(
          (i ? 1 : -1) * (0.22 + progress * 0.65),
          -0.32 + 0.59 * progress + 0.12 * bounce,
          0.66
        )
      })
    } else {
      const gift = props[state]
      gift.position.set(0, -0.68 + lift * 0.37 + 0.06 * bounce, 0.79 + 0.28 * lift)
      gift.rotation.y = 0.17 * Math.sin(t * 2.7)
      paws.forEach((paw, i) => {
        paw.visible = true
        paw.position.copy(gift.position)
        paw.position.x = (i ? 1 : -1) * (state === 'moon' ? 0.318 : 0.403)
        paw.position.y -= 0.086
      })
    }
  }
}
export { greetings }
