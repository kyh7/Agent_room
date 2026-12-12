import * as T from 'three'
import { random, carpet, printArt } from './art.js'
import {
  group,
  mesh,
  box,
  ball,
  cyl,
  ring,
  line,
  star3,
  plane,
  glow,
  shadow,
  light,
  batch,
  flat
} from './shapes.js'
import { makeQuilt } from './quilt.js'
import { catalog } from './layout.js'

const wood = '#97502d',
  oak = '#c87c42',
  edge = '#e4a366',
  dark = '#522a23',
  gold = '#efb455',
  cream = '#ffe5b1'
const colors = ['#a84339', '#315372', '#356567', '#e5ae50', '#e7cf9a', '#763848', '#487e83', '#304062']
const pick = (i) => colors[(i + 80) % colors.length]
const bulb = flat('#fff4ae')
function foot(p, x, z, h, r = 0.083) {
  cyl(p, wood, r * 1.24, r * 0.87, h, x, h / 2, z)
  cyl(p, gold, r * 0.92, r * 0.92, 0.07, x, 0.047, z)
  shadow(p, r * 4.8, r * 4.8, x, z)
}
function drawer(p, x, y, z, w, h) {
  box(p, wood, w, h, 0.11, x, y, z, 0.025)
  box(p, oak, w - 0.075, h - 0.07, 0.025, x, y, z + 0.056, 0.016)
  ball(p, gold, 0.063, 0.063, 0.069, x, y, z + 0.105)
}
function bookStack(p) {
  for (let i = 0; i < 3; i++) {
    const b = group(p, 0, 0.056 + i * 0.1, 0)
    b.rotation.y = [-0.09, 0.09, -0.17][i]
    const w = [0.64, 0.65, 0.54][i],
      d = 0.43,
      color = pick([0, 4, 2][i])
    box(b, cream, w - 0.035, 0.076, d - 0.018, 0, 0, 0, 0.012, 1)
    for (const s of [-1, 1]) box(b, color, w, 0.015, d, 0, s * 0.043, 0, 0.007, 1)
    box(b, color, 0.045, 0.1, d, -w * 0.5, 0, 0, 0.018, 1)
  }
}
export function openBook(p) {
  for (const s of [-1, 1]) {
    const side = group(p, s * 0.255, 0.068, 0)
    side.rotation.z = s * 0.118
    box(side, '#88412b', 0.54, 0.044, 0.7, 0, -0.033, 0, 0.02)
    // Gold tooling on the outside of the binding, visible when BULE reads.
    for (const z of [-0.285, 0.285]) box(side, gold, 0.424, 0.005, 0.011, 0, -0.056, z, 0)
    box(side, gold, 0.011, 0.005, 0.578, s * 0.209, -0.056, 0, 0)
    if (s === 1) {
      const emblem = star3(side, gold, 0.105, 0, -0.058, 0, 4)
      emblem.rotation.x = Math.PI / 2
    }
    box(side, '#fff3ce', 0.52, 0.063, 0.665, 0, 0.015, 0, 0.025)
    for (let k = 0; k < 7; k++)
      box(side, '#ad7b54', 0.36 - (k % 3) * 0.04, 0.006, 0.013, 0, 0.05, -0.218 + k * 0.064, 0)
  }
  box(p, '#d84635', 0.032, 0.01, 0.54, 0.05, 0.057, 0.16, 0)
}
function plant(p, type) {
  const big = type === 'plant',
    flowers = type === 'flowers',
    r = big ? 0.425 : flowers ? 0.168 : 0.205
  const h = big ? 0.72 : flowers ? 0.39 : 0.32
  const color = big ? '#d4834d' : flowers ? '#4a93aa' : '#fbdea2'
  cyl(p, color, r, r * 0.78, h, 0, h / 2, 0)
  cyl(p, dark, r * 0.97, r * 0.98, 0.025, 0, h, 0)
  ring(p, color, r, 0.044, 0, h, 0, true)
  ring(p, gold, r * 0.94, 0.016, 0, h * 0.68, 0, true)
  const rnd = random(36)
  if (flowers) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        x = Math.cos(a) * 0.18,
        z = Math.sin(a) * 0.18,
        y = 0.655 + rnd() * 0.2
      line(
        p,
        '#478151',
        [
          [0, 0.32, 0],
          [x * 0.45, 0.51, z * 0.45],
          [x, y, z]
        ],
        0.012
      )
      const f = group(p, x, y, z)
      f.rotation.set(-0.64, a, 0, 'YXZ')
      for (let j = 0; j < 6; j++) {
        const t = (j * Math.PI) / 3
        ball(f, '#fff2da', 0.033, 0.049, 0.025, 0.06 * Math.sin(t), 0.06 * Math.cos(t), 0, 10).rotation.z =
          -t
      }
      ball(f, '#ffad26', 0.04, 0.04, 0.04, 0, 0, 0, 12)
    }
    return
  }
  if (big)
    line(
      p,
      '#735434',
      [
        [0, 0.36, 0],
        [-0.09, 1.2, 0.03],
        [0.07, 1.9, 0],
        [0.02, 2.3, 0.02]
      ],
      0.046
    )
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      t = i / 15,
      rad = big ? 0.42 - 0.24 * t : 0.23 - 0.2 * t
    const y = big ? 0.97 + t * 1.41 : 0.39 + 0.25 * t
    const g = group(p, 0, 0, 0)
    g.rotation.y = a
    if (big)
      line(
        g,
        '#54823f',
        [
          [0, y - 0.22, 0],
          [rad * 0.5, y - 0.07, 0],
          [rad, y, 0]
        ],
        0.018
      )
    const leaf = ball(
      g,
      ['#418652', '#649b50', '#2d674c', '#88ae57'][i % 4],
      big ? 0.207 : 0.077,
      big ? 0.41 : 0.206,
      big ? 0.081 : 0.048,
      rad,
      y,
      0,
      12
    )
    leaf.rotation.z = -1.15 + t * 0.89 + rnd() * 0.13
    leaf.rotation.y = 0.6
    leaf.userData.moving = true
    leaf.name = 'leaf'
  }
}
function shelf(p) {
  box(p, dark, 2.45, 3.55, 0.11, 0, 1.88, -0.426)
  for (const s of [-1, 1]) {
    box(p, wood, 0.15, 3.71, 0.98, s * 1.15, 1.86, 0)
    box(p, oak, 0.092, 3.52, 0.06, s * 1.15, 1.94, 0.49)
  }
  for (const y of [0.145, 0.85, 1.55, 2.25, 2.95, 3.685]) {
    box(p, wood, 2.43, 0.125, 0.99, 0, y, 0)
    box(p, oak, 2.42, 0.071, 0.054, 0, y + 0.009, 0.48, 0.012)
  }
  box(p, oak, 2.54, 0.148, 1.03, 0, 3.725, 0, 0.045)
  box(p, edge, 2.47, 0.035, 1.02, 0, 3.63, 0, 0.012)
  for (const s of [-1, 1]) drawer(p, s * 0.529, 0.5, 0.409, 1.024, 0.55)
  const rnd = random(21)
  for (let row = 0; row < 4; row++) {
    let x = -1.03,
      y = 0.922 + 0.7 * row
    const end = row === 1 ? 0.23 : row === 3 ? 0.43 : 1.035
    while (x < end - 0.125) {
      const w = 0.094 + rnd() * 0.115,
        h = 0.344 + 0.21 * rnd(),
        d = 0.39 + rnd() * 0.102
      const b = group(p, x + w / 2, y + h / 2, 0.175 + rnd() * 0.038)
      if (x > end - 0.32) b.rotation.z = -0.13
      box(b, pick(Math.floor(rnd() * 16)), w - 0.007, h, d, 0, 0, 0, 0.015, 1)
      if (rnd() > 0.27)
        for (const s of [-1, 1]) box(b, gold, w - 0.02, 0.017, 0.009, 0, s * (h * 0.5 - 0.064), d * 0.5, 0)
      if (rnd() > 0.55) box(b, cream, w * 0.5, 0.072, 0.009, 0, 0.043, d * 0.5, 0)
      x += w
    }
  }
  bookStack(group(p, 0.675, 1.622, 0.15))
  const vase = group(p, 0.77, 3.02, 0.12)
  ball(vase, '#4a999b', 0.199, 0.215, 0.199, 0, 0.207, 0)
  cyl(vase, '#60a9a6', 0.103, 0.097, 0.192, 0, 0.392, 0)
  ring(vase, gold, 0.1, 0.017, 0, 0.49, 0, true)
}
function sofa(p) {
  for (const x of [-1.57, 1.57]) for (const z of [-0.52, 0.52]) foot(p, x, z, 0.34, 0.113)
  box(p, '#223359', 3.65, 0.51, 1.49, 0, 0.512, 0, 0.19, 4)
  box(p, '#304c80', 3.74, 1.27, 0.55, 0, 1, -0.52, 0.249, 4)
  for (const s of [-1, 1]) {
    box(p, '#385888', 0.455, 0.86, 1.585, s * 1.687, 0.803, 0, 0.194, 4)
    box(p, '#476a9e', 1.5, 0.355, 1.236, s * 0.738, 0.811, 0.14, 0.151, 4)
    box(p, '#4469a0', 1.51, 0.96, 0.46, s * 0.744, 1.192, -0.322, 0.195, 4).rotation.x = -0.16
    for (const k of [-0.27, 0.27]) ball(p, '#335588', 0.044, 0.044, 0.022, s * 0.744 + k, 1.27, -0.102)
    const cushion = group(p, s * 1.154, 1.278, 0.244)
    cushion.rotation.set(-0.32, -s * 0.39, s * 0.256)
    box(cushion, s < 0 ? '#ffc156' : '#ffdda0', 0.77, 0.75, 0.317, 0, 0, 0, 0.151, 5)
    if (s > 0)
      for (let k = -2; k <= 2; k++) box(cushion, '#b96446', 0.493, 0.044, 0.013, 0, k * 0.106, 0.158, 0.006)
    else star3(cushion, '#ffedac', 0.213, 0, 0, 0.154)
  }
}
function lamp(p, tall) {
  const y = tall ? 2.85 : 0.939,
    r = tall ? 0.515 : 0.384
  cyl(p, dark, r * 0.76, r * 0.86, 0.07, 0, 0.045, 0)
  cyl(p, gold, r * 0.59, r * 0.74, 0.057, 0, 0.111, 0)
  cyl(p, gold, 0.039, 0.046, y, 0, y / 2, 0)
  ball(p, oak, 0.101, 0.133, 0.101, 0, y - 0.34, 0)
  const shade = flat('#ffdb82')
  if (tall) {
    cyl(p, shade, 0.33, r, 0.762, 0, y, 0, 32)
    for (const s of [-1, 1]) ring(p, oak, s === 1 ? 0.33 : r, 0.028, 0, y + s * 0.38, 0, true)
    for (let j = 0; j < 16; j++) {
      const g = group(p, 0, y, 0)
      g.rotation.y = (j * Math.PI) / 8
      cyl(g, flat('#ffedab'), 0.011, 0.011, 0.769, 0, 0, 0.417, 6).rotation.x = -0.23
    }
  } else {
    const dome = mesh(
      p,
      new T.SphereGeometry(r, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      '#21786b',
      0,
      y - 0.099,
      0
    )
    dome.scale.y = 0.78
    ring(p, gold, r, 0.024, 0, y - 0.095, 0, true)
    cyl(p, shade, r * 0.96, r * 0.92, 0.052, 0, y - 0.119, 0)
    ball(p, gold, 0.057, 0.057, 0.057, 0, y + 0.213, 0)
  }
  ball(p, bulb, 0.106, 0.112, 0.106, 0, y - (tall ? 0.39 : 0.16), 0)
  glow(p, '#ffb047', tall ? 3.9 : 1.99, 0, y - 0.21, 0.415, 0.74)
  light(p, 0, y - (tall ? 0.49 : 0.25), 0.076, tall ? 13 : 3.7, tall ? 6 : 4.55)
}
function tree(p) {
  cyl(p, wood, 0.282, 0.32, 0.68, 0, 0.353, 0)
  for (let m = 0; m < 5; m++) {
    const r = 1 - m * 0.14,
      y = 0.414 + m * 0.46,
      clr = ['#0b5147', '#176451', '#1e7657', '#25865b', '#319260'][m]
    cyl(p, clr, 0.042, r, 1.04, 0, y + 0.52, 0, 26)
    for (let j = 0; j < 11; j++) {
      const g = group(p, 0, y, 0)
      g.rotation.y = (j * 2 * Math.PI) / 11 + m
      ball(g, clr, 0.29 * r, 0.16 * r, 0.24 * r, 0, 0.068, r * 0.759, 12).rotation.x = 0.25
    }
  }
  const pts = [],
    rnd = random(25)
  for (let j = 0; j <= 128; j++) {
    const t = j / 128,
      a = t * Math.PI * 9.1,
      y = 0.615 + t * 2.276,
      r = 1.017 - t * 0.74 - 0.06 * Math.sin((y - 0.412) * 13.65)
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    pts.push([x, y, z])
    if (j % 2 === 0) {
      const tint = ['#ffdb79', '#fff3ac', '#ffab8a', '#ffe99a', '#a9ebe4'][(j / 2) % 5]
      ball(p, flat(tint), 0.042, 0.042, 0.042, x, y, z, 10)
      glow(p, tint, 0.435, x, y, z, 0.8)
    }
  }
  line(p, gold, pts, 0.014, false, 151)
  for (let k = 0; k < 39; k++) {
    const y = 0.613 + k * 0.055 + rnd() * 0.15,
      a = 2.4 * k,
      r = 1.04 - (y - 0.5) * 0.344
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    const ornament = ball(
      p,
      ['#cc1928', '#ffc23c', '#fae8c5', '#b92b35'][k % 4],
      0.104,
      0.116,
      0.104,
      x,
      y,
      z,
      14
    )
    ornament.name = 'ornament'
    ornament.userData.moving = true
    cyl(p, gold, 0.032, 0.034, 0.049, x, y + 0.108, z, 8)
  }
  star3(p, flat('#ffdb61'), 0.307, 0, 3.243, 0).rotation.y = 0.57
  glow(p, '#ffc03a', 1.65, 0, 3.25, 0.12, 0.85)
  light(p, 0.26, 1.62, 1.44, 3.2, 3.69)
}
function present(p, w, h, x, z, c, ribbon, angle) {
  const g = group(p, x, 0, z)
  g.rotation.y = angle
  box(g, c, w, h, w, 0, h / 2, 0)
  box(g, c, w * 1.062, 0.133, w * 1.062, 0, h - 0.05, 0, 0.02)
  for (let i = 0; i < 2; i++) {
    const b = group(g, 0, 0, 0)
    b.rotation.y = (i * Math.PI) / 2
    box(b, ribbon, w * 0.186, h + 0.034, w * 1.08, 0, h * 0.5, 0, 0.015)
    for (const s of [-1, 1])
      line(
        b,
        ribbon,
        [
          [0, h, 0],
          [s * 0.137, h + 0.149, 0],
          [s * 0.18, h + 0.06, 0],
          [0, h + 0.03, 0]
        ],
        0.021
      )
  }
}
function garland(p) {
  const path = []
  for (let j = 0; j <= 48; j++) {
    const x = j / 12 - 2,
      y = 0.391 - 0.508 * Math.abs(Math.sin((j * Math.PI) / 24))
    path.push([x, y, 0.085])
    if (j % 4 === 2) {
      const color = j % 12 === 6 ? '#ffbf40' : '#ffdd77'
      cyl(p, dark, 0.021, 0.025, 0.079, x, y - 0.043, 0.093)
      if (j % 12 === 6) star3(p, flat('#ffde76'), 0.13, x, y - 0.189, 0.093)
      else ball(p, bulb, 0.059, 0.085, 0.059, x, y - 0.12, 0.093)
      glow(p, color, 0.836, x, y - 0.127, 0.134, 0.78)
    }
  }
  line(p, dark, path, 0.018, false, 50)
}
function wreath(p) {
  ring(p, '#1a563e', 0.46, 0.127, 0, 0, 0.121)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12,
      b = group(p, 0.469 * Math.sin(a), 0.469 * Math.cos(a), 0.207)
    b.rotation.z = -a
    ball(b, j % 2 ? '#327956' : '#518747', 0.101, 0.173, 0.093, 0, 0, 0, 12).rotation.z = 0.86
    if (j % 3 === 0) ball(b, j % 2 ? gold : '#d32b33', 0.069, 0.069, 0.069, 0, 0, 0.08)
  }
  for (const s of [-1, 1]) {
    ball(p, '#cf242a', 0.163, 0.112, 0.083, s * 0.151, -0.409, 0.33).rotation.z = s * 0.265
    box(p, '#b42029', 0.108, 0.25, 0.056, s * 0.109, -0.54, 0.318, 0.027).rotation.z = s * 0.456
  }
  ball(p, gold, 0.083, 0.083, 0.081, 0, -0.412, 0.366)
}
function build(type) {
  const p = new T.Group(),
    c = catalog[type]
  if (!c.wall && !c.rug)
    shadow(p, c.w * 1.53, c.d * 1.55, 0, 0, c.prop ? 0.59 : 0.66, c.prop ? 0.009 : 0.037)
  if (!c.wall && !c.rug) shadow(p, c.w * 1.12, c.d * 1.14, 0, 0, 0.33, c.prop ? 0.007 : 0.039)
  switch (type) {
    case 'shelf':
      shelf(p)
      break
    case 'desk':
      for (const x of [-1.66, 1.66]) for (const z of [-0.565, 0.565]) foot(p, x, z, 1.22, 0.096)
      box(p, wood, 3.625, 0.354, 1.344, 0, 1.079, 0)
      for (const x of [-1.142, 0, 1.142]) drawer(p, x, 1.072, 0.665, 1.093, 0.313)
      box(p, oak, 3.78, 0.16, 1.52, 0, 1.24, 0, 0.057)
      box(p, edge, 3.715, 0.029, 1.489, 0, 1.212, 0, 0.014)
      break
    case 'chair':
      for (const x of [-0.453, 0.453]) for (const z of [-0.439, 0.439]) foot(p, x, z, 0.734, 0.069)
      box(p, wood, 1.167, 0.161, 1.14, 0, 0.724, 0, 0.079)
      box(p, '#ce8441', 1.182, 0.245, 1.154, 0, 0.866, 0, 0.114, 4)
      for (const s of [-1, 1])
        cyl(p, wood, 0.066, 0.082, 0.971, s * 0.434, 1.199, -0.443).rotation.x = -0.137
      box(p, oak, 1.22, 0.514, 0.189, 0, 1.532, -0.499, 0.093).rotation.x = -0.139
      box(p, '#edab5f', 1.119, 0.41, 0.167, 0, 1.543, -0.425, 0.082).rotation.x = -0.139
      break
    case 'bed': {
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) foot(p, side * 0.91, end * 1.58, 0.43, 0.104)
        cyl(p, oak, 0.092, 0.098, 1.38, side * 0.96, 0.76, -1.63)
        ball(p, gold, 0.105, 0.105, 0.105, side * 0.96, 1.46, -1.63)
      }
      box(p, wood, 2.14, 0.32, 3.52, 0, 0.45, 0, 0.11)
      box(p, edge, 2.15, 0.05, 3.53, 0, 0.54, 0, 0.022)
      box(p, oak, 2, 1.03, 0.18, 0, 0.98, -1.62, 0.09)
      box(p, '#385681', 1.72, 0.72, 0.17, 0, 1.06, -1.56, 0.08)
      star3(p, flat('#ffda87'), 0.149, 0, 1.28, -1.45)
      glow(p, '#ffae44', 1.62, 0, 1.32, -1.31, 0.62)
      light(p, -1.12, 2.23, -0.12, 2.05, 3.8, 0xffa44b)
      box(p, '#f9ecd5', 2.02, 0.32, 3.24, 0, 0.73, 0.04, 0.15, 4)
      box(p, '#fff4d8', 1.55, 0.27, 0.77, 0, 0.99, -1.02, 0.134, 5).rotation.x = 0.14
      makeQuilt(p)
      break
    }
    case 'sofa':
      sofa(p)
      break
    case 'stand':
      for (const x of [-0.4, 0.4]) for (const z of [-0.342, 0.342]) foot(p, x, z, 0.25)
      box(p, wood, 1.056, 0.858, 0.94, 0, 0.623, 0)
      for (const y of [0.422, 0.844]) drawer(p, 0, y, 0.461, 0.943, 0.367)
      box(p, oak, 1.12, 0.117, 1.02, 0, 1.061, 0)
      break
    case 'table':
      for (const x of [-0.53, 0.53]) for (const z of [-0.391, 0.391]) foot(p, x, z, 0.672, 0.074)
      for (const [y, r, h, col] of [
        [0.649, 0.915, 0.118, wood],
        [0.714, 0.947, 0.133, oak],
        [0.686, 0.956, 0.035, edge]
      ])
        cyl(p, col, r, r, h, 0, y, 0, 54).scale.z = 0.795
      break
    case 'stool':
      cyl(p, '#be692c', 0.48, 0.48, 0.53, 0, 0.337, 0)
      for (let i = 0; i < 6; i++) ring(p, '#e4994d', 0.49, 0.072, 0, 0.115 + i * 0.091, 0, true)
      ball(p, '#ffb857', 0.555, 0.166, 0.555, 0, 0.536, 0)
      break
    case 'plant':
    case 'fern':
    case 'flowers':
      plant(p, type)
      break
    case 'books':
      bookStack(p)
      break
    case 'book':
      openBook(p)
      {
        const pivot = group(p, 0, 0.095, 0)
        pivot.name = 'paper'
        const sheet = box(pivot, '#fff2cb', 0.5, 0.005, 0.65, 0.25, 0, 0, 0)
        sheet.userData.moving = true
        for (let k = 0; k < 7; k++)
          box(pivot, '#b99066', 0.32, 0.006, 0.011, 0.25, 0.003, -0.218 + k * 0.064, 0).userData.moving =
            true
      }
      break
    case 'globe': {
      cyl(p, wood, 0.213, 0.251, 0.071, 0, 0.045, 0)
      cyl(p, gold, 0.041, 0.061, 0.219, 0, 0.155, 0)
      const g = group(p, 0, 0.584, 0)
      g.rotation.z = -0.275
      ring(g, gold, 0.389, 0.025, 0, 0, 0)
      const sphere = group(g)
      sphere.name = 'earth'
      ball(sphere, '#287897', 0.34, 0.34, 0.34, 0, 0, 0, 28)
      for (let i = 0; i < 19; i++) {
        const a = i * 2.58,
          b = Math.sin(i * 6.6)
        const patch = group(sphere, 0, 0, 0)
        patch.rotation.set(b, a, 0.82 * i, 'YXZ')
        ball(patch, i % 3 ? '#9eaa63' : '#f1be69', 0.073 + 0.026 * (i % 2), 0.135, 0.043, 0, 0, 0.313, 12)
      }
      batch(sphere)
      break
    }
    case 'mug':
      for (let i = 0; i < 4; i++) {
        const mist = ball(
          p,
          new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, color: '#fff3e2' }),
          0.014,
          0.066,
          0.018,
          0,
          0.4,
          0,
          8
        )
        mist.userData.offset = i * 0.25
        mist.userData.skip = true
        mist.name = 'steam'
      }
      cyl(p, '#e9c9a1', 0.145, 0.125, 0.292, 0, 0.155, 0)
      cyl(p, '#533226', 0.132, 0.132, 0.013, 0, 0.298, 0)
      ring(p, cream, 0.139, 0.013, 0, 0.305, 0, true)
      ring(p, '#e9c9a1', 0.086, 0.025, 0.139, 0.176, 0)
      star3(p, '#a14c34', 0.064, 0, 0.157, 0.139)
      break
    case 'art':
    case 'memo':
      box(p, oak, c.w, c.h, 0.107, 0, 0, 0.055)
      box(p, type === 'art' ? cream : wood, c.w - 0.09, c.h - 0.09, 0.02, 0, 0, 0.115, 0.009)
      plane(p, new T.MeshBasicMaterial({ map: printArt(type) }), c.w - 0.195, c.h - 0.191, 0, 0, 0.129)
      break
    case 'clock':
      cyl(p, wood, 0.51, 0.51, 0.159, 0, 0, 0.089, 48).rotation.x = Math.PI / 2
      ring(p, gold, 0.457, 0.026, 0, 0, 0.17)
      cyl(p, cream, 0.44, 0.44, 0.017, 0, 0, 0.161, 48).rotation.x = Math.PI / 2
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        box(p, dark, 0.028, 0.067, 0.024, 0.37 * Math.sin(a), 0.37 * Math.cos(a), 0.187, 0).rotation.z = -a
      }
      for (const [label, len] of [
        ['hours', 0.222],
        ['minutes', 0.313],
        ['seconds', 0.364]
      ]) {
        const pivot = group(p, 0, 0, 0.201)
        pivot.name = label
        if (label === 'seconds') pivot.position.z += 0.021
        const hand = box(
          pivot,
          flat(label === 'seconds' ? '#b83f25' : dark),
          label === 'seconds' ? 0.013 : 0.036,
          len,
          0.021,
          0,
          len / 2,
          0,
          0.009
        )
        hand.castShadow = false
      }
      ball(p, gold, 0.05, 0.05, 0.043, 0, 0, 0.208)
      break
    case 'lamp':
    case 'floorLamp':
      lamp(p, type === 'floorLamp')
      break
    case 'nightLamp':
      cyl(p, wood, 0.21, 0.24, 0.11, 0, 0.06, 0)
      ring(p, gold, 0.21, 0.014, 0, 0.108, 0, true)
      ball(p, flat('#ffdc92'), 0.223, 0.257, 0.223, 0, 0.343, 0)
      star3(p, gold, 0.09, 0, 0.35, 0.22)
      glow(p, '#ffb358', 1.5, 0, 0.35, 0.24, 0.5)
      light(p, 0, 0.48, 0.22, 1.4, 3, 0xffa550)
      break
    case 'candle':
      cyl(p, cream, 0.146, 0.145, 0.343, 0, 0.171, 0)
      ball(p, bulb, 0.049, 0.105, 0.049, 0, 0.424, 0).name = 'flame'
      light(p, 0, 0.473, 0, 0.9, 2.3)
      glow(p, '#ffaf32', 1, 0, 0.419, 0)
      break
    case 'tree':
      tree(p)
      break
    case 'gifts':
      present(p, 0.654, 0.676, -0.28, 0.038, '#b42734', gold, -0.176)
      present(p, 0.491, 0.413, 0.37, 0.197, cream, '#c72c30', 0.31)
      present(p, 0.384, 0.527, 0.272, -0.242, '#328482', gold, -0.14)
      break
    case 'wreath':
      wreath(p)
      break
    case 'garland':
      garland(p)
      break
    case 'rug':
      cyl(p, '#1d304a', 0.5, 0.5, 0.026, 0, 0.014, 0, 80).scale.set(c.w * 0.994, 1, c.d * 0.994)
      plane(
        p,
        new T.MeshStandardMaterial({ map: carpet(), roughness: 1, alphaTest: 0.45 }),
        c.w,
        c.d,
        0,
        0.029,
        0
      ).rotation.x = -Math.PI / 2
      break
  }
  return batch(p)
}
const cache = new Map()
export function model(type) {
  if (!cache.has(type)) cache.set(type, build(type))
  const copy = cache.get(type).clone()
  if (['mug', 'garland', 'tree', 'candle', 'lamp', 'floorLamp', 'bed', 'nightLamp'].includes(type))
    copy.traverse((o) => {
      if (o.isSprite || (o.material?.isMeshBasicMaterial && !o.material.map)) {
        o.material = o.material.clone()
        o.userData.owned = true
      }
    })
  return copy
}
