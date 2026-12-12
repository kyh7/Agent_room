import { harbour } from './harbour.js'
import * as T from 'three'
import { W, D, H } from './layout.js'
import { random, woodGrain } from './art.js'
import { group, box, cyl, ball, plane, shadow, batch, line } from './shapes.js'

const trim = '#673929',
  honey = '#b57240',
  gold = '#df9b56',
  ink = '#203e77'
function wall(scene, length, x, z, angle) {
  const p = group(scene, x, 0, z)
  p.rotation.y = angle
  box(p, ink, length + 0.22, H - 0.095, 0.24, 0, H / 2, -0.12, 0.03)
  for (const [y, h, d, col] of [
    [0.66, 1.34, 0.07, trim],
    [0.135, 0.23, 0.19, honey],
    [1.344, 0.12, 0.166, honey],
    [1.413, 0.041, 0.19, gold],
    [H - 0.133, 0.194, 0.316, trim],
    [H - 0.269, 0.062, 0.298, honey],
    [H, 0.136, 0.383, honey]
  ]) {
    box(p, col, length + 0.361, h, d, 0, y, -0.06 + d * 0.53, 0.024)
  }
  const n = Math.round(length / 0.72)
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) * length) / n - length / 2
    box(p, '#79432e', length / n - 0.033, 0.976, 0.057, x, 0.743, 0.024, 0.01)
    box(p, '#905332', length / n - 0.171, 0.788, 0.044, x, 0.748, 0.046, 0.014)
  }
  for (const s of [-1, 1]) {
    const x = (s * length) / 2
    box(p, trim, 0.206, H, 0.357, x, H / 2, -0.073, 0.039)
    box(p, honey, 0.121, H, 0.056, x, H / 2, 0.09, 0.02)
    for (const y of [0.185, 1.373, H - 0.163]) box(p, honey, 0.251, 0.145, 0.39, x, y, -0.064)
  }
  return p
}
function curtain(p, s) {
  const g = group(p, 2.698 * s, 1.83, 0.293)
  const blue = '#254674'
  for (let k = 0; k < 6; k++) {
    const path = []
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        w = 0.27 + Math.pow(Math.abs(t - 0.331), 1.3) * 1.24
      path.push([s * (0.257 - w * (k / 5)), t * 2.84, 0.017 * Math.sin(t * 3) + 0.032 * (k % 2)])
    }
    line(g, k % 2 ? blue : '#315787', path, 0.088, false, 19)
  }
  box(g, '#e9aa56', 0.484, 0.126, 0.273, s * 0.116, 0.955, 0.009, 0.061)
  line(
    g,
    gold,
    [
      [0, 0.962, 0.114],
      [-s * 0.172, 0.871, 0.144],
      [-s * 0.179, 0.683, 0.146]
    ],
    0.019
  )
  cyl(g, gold, 0.042, 0.071, 0.2, -s * 0.179, 0.624, 0.146)
  return batch(g)
}
export function makeRoom(scene) {
  const base = group(scene)
  box(base, '#36202a', W + 0.09, 0.229, D + 0.09, 0, -0.465, 0, 0.104)
  box(base, trim, W + 0.324, 0.383, D + 0.324, 0, -0.26, 0, 0.115)
  box(base, honey, W + 0.346, 0.06, D + 0.346, 0, -0.323, 0, 0.029)
  box(base, '#d79757', W + 0.36, 0.136, D + 0.36, 0, -0.092, 0, 0.054)
  box(base, '#653027', W, 0.068, D, 0, -0.047, 0)
  batch(base)
  const map = woodGrain(),
    rnd = random(38)
  const woods = ['#ce854c', '#d5915b', '#c8804c', '#cd8755', '#da965c'].map(
    (color) => new T.MeshStandardMaterial({ color, map, roughness: 0.46 })
  )
  for (let k = 0; k < 16; k++) {
    const d = D / 16,
      z = -D / 2 + d * (k + 0.5)
    let x = -W / 2
    while (x < W / 2 - 0.01) {
      let len = x === -W / 2 ? 1 + (k % 3) * 1.06 : 3.2 + rnd() * 0.51
      if (x + len > W / 2 - 0.58) len = W / 2 - x
      box(
        base,
        woods[Math.floor(rnd() * 5)],
        len - 0.009,
        0.083,
        d - 0.009,
        x + len / 2,
        -0.0415,
        z,
        0.014,
        1
      )
      x += len
    }
  }
  shadow(base, W, 1.25, 0, -D / 2 + 0.5, 0.54, 0.013)
  shadow(base, 1.25, D, -W / 2 + 0.5, 0, 0.54, 0.014)
  const left = batch(wall(scene, D, -W / 2, 0, Math.PI / 2))
  const back = wall(scene, W, 0, -D / 2, 0)
  const window = group(back, 0.16, 3.187, 0)
  box(window, trim, 5.72, 2.98, 0.168, 0, 0, 0.089)
  const glass = plane(window, new T.MeshBasicMaterial(), 5.505, 2.752, 0, 0, 0.18)
  for (const s of [-1, 1]) {
    for (const x of [2.749, 0.812]) {
      box(window, trim, x > 2 ? 0.138 : 0.079, 2.828, 0.136, x * s, 0, 0.204, 0.014)
      box(window, honey, 0.03, 2.798, 0.022, x * s, 0, 0.275, 0.005)
    }
    box(window, honey, 5.706, 0.093, 0.14, 0, s * 1.39, 0.191, 0.018)

    ball(window, gold, 0.106, 0.106, 0.106, s * 3.01, 1.517, 0.289)
  }
  box(window, trim, 5.51, 0.063, 0.083, 0, 0.856, 0.223, 0.009)
  box(window, honey, 5.944, 0.116, 0.477, 0, -1.445, 0.225, 0.028)
  cyl(window, gold, 0.039, 0.039, 6, 0, 1.522, 0.289).rotation.z = Math.PI / 2
  batch(back)
  const curtains = [-1, 1].map((side) => curtain(back, side))
  const port = harbour(scene, window, glass)
  return {
    left,
    back,
    glass,
    ...port,
    get weights() {
      return port.weights
    },
    update(dt, t, settings, feedback) {
      curtains.forEach((g, i) => {
        g.visible = settings.curtain > 0
        g.scale.x = T.MathUtils.clamp(settings.curtain, 0.6, 1.34)
        g.rotation.y = settings.motion ? 0.048 * Math.sin(t * (0.71 + i * 0.12) + i * 2) : 0
        g.rotation.z = settings.motion ? 0.009 * Math.sin(t * 0.57 + i * 4) : 0
      })
      port.update(dt, t, settings, feedback, back.visible)
    }
  }
}
