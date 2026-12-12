import * as T from 'three'
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
export function texture(ctx) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function star(c, x, y, r, color, points = 4, ratio = 0.27, turn = 0) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const t = turn + (Math.PI * i) / points,
      a = i % 2 ? ratio * r : r
    c.lineTo(x + Math.sin(t) * a, y - Math.cos(t) * a)
  }
  c.closePath()
  c.fill()
}
export function disk(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
export function gradient(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function background(w, h, phase = 'night') {
  const c = canvas(w, h),
    rnd = random(43)
  const g = c.createRadialGradient(
    w * 0.5,
    h * 0.43,
    h * 0.1,
    w * 0.5,
    h * 0.49,
    Math.max(w * 0.65, h * 0.8)
  )
  const palette = {
    dawn: ['#dfac94', '#765f7e', '#243458'],
    day: ['#8bcade', '#426da2', '#183358'],
    dusk: ['#d18272', '#734870', '#271f47'],
    night: ['#243c64', '#142645', '#080f24']
  }[phase]
  palette.forEach((col, i) => g.addColorStop(i / 2, col))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 5200; i++) {
    c.globalAlpha = 0.16 + rnd() * 0.64
    const x = rnd() * w,
      y = rnd() * h
    disk(c, x, y, 0.4 + rnd() ** 3 * 1.5, rnd() < 0.4 ? '#ffe4a7' : '#9bbcf9')
  }
  c.globalAlpha = 0.87
  for (const [x, y, r] of [
    [0.091, 0.32, 6],
    [0.886, 0.25, 7],
    [0.8, 0.84, 4],
    [0.958, 0.59, 4],
    [0.23, 0.82, 4],
    [0.17, 0.54, 3],
    [0.32, 0.09, 4],
    [0.69, 0.12, 3],
    [0.041, 0.73, 4],
    [0.815, 0.37, 3]
  ])
    star(c, w * x, h * y, r, r >= 5 ? '#ffdc8b' : '#a0c8fc')
  c.globalAlpha = 1
  c.save()
  c.translate(w * 0.5, h * 0.82)
  c.scale(w * 0.37, h * 0.16)
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  shade.addColorStop(0, '#000617e6')
  shade.addColorStop(1, '#00061700')
  disk(c, 0, 0, 1, shade)
  c.restore()
  return texture(c)
}
export function woodGrain() {
  const c = canvas(1024, 128),
    rnd = random(91)
  c.fillStyle = '#f9f5f0'
  c.fillRect(0, 0, 1024, 128)
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 1024,
      y = rnd() * 128
    c.strokeStyle = rnd() < 0.6 ? '#97553123' : '#ffffff8a'
    c.lineWidth = rnd() * 2
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x - 100, y + 1, x - 150, y - 5, x - rnd() * 600, y + 2)
    c.stroke()
  }
  return texture(c)
}
export function city(phase) {
  const night = phase === 'night'
  const sky = {
    dawn: ['#688ed1', '#f7b296', '#ffdb9b', '#fff3cb'],
    day: ['#428ed3', '#75cbff', '#c0ecff', '#ffefd2'],
    dusk: ['#493777', '#c1699b', '#ff976d', '#ffd284'],
    night: ['#091642', '#2043a0', '#7652a3', '#f79884']
  }[phase]
  const w = 1800,
    h = 900,
    rnd = random(1103)
  let c = canvas(w, h)
  const far = c.canvas
  const floors = []
  for (let k = 0; k < 2; k++) {
    c.beginPath()
    c.moveTo(0, 670)
    for (let x = 0; x < w + 10; x += 9)
      c.lineTo(x, 432 + 56 * k + Math.sin(x * 0.009) * 40 - Math.cos(x * 0.017 + k) * 24 + rnd() * 15)
    c.lineTo(w, 670)
    c.fillStyle = k ? '#26366b' : '#484383'
    c.fill()
  }
  const base = 678
  function tower(x, width, height, tint, special = 0) {
    const y = base - height
    c.fillStyle = phase === 'day' ? '#5789b1' : phase === 'dawn' ? '#827393' : tint
    c.fillRect(x, y, width, height)
    c.fillStyle = '#070f334f'
    c.fillRect(x, y, width * 0.32, height)
    const lamps = ['#f9d870', '#fef2c7', '#77daff', '#5f88e9', '#ff8e76']
    for (let a = 4; a < width - 3; a += 8) {
      for (let b = 7; b < height; b += 12) {
        if (rnd() > 0.45) continue
        c.fillStyle = lamps[Math.floor(rnd() * lamps.length)]
        if (phase === 'day' || phase === 'dawn') c.fillStyle = '#9bd9ea'
        c.fillRect(x + a, y + b, 4, 5)
        if (special && b < height - 126 && (a + b) % 29 === 0) floors.push([x + a, y + b])
      }
    }
    c.strokeStyle = ['#67bfff', '#f477a9', '#ffda88', '#a7eeff'][Math.floor(rnd() * 4)]
    c.lineWidth = 3
    if (rnd() > 0.46) c.strokeRect(x + 1, y + 1, width - 2, 3)
    if (special === 1) {
      c.fillStyle = '#16244d'
      c.fillRect(x + width * 0.18, y - 17, width * 0.64, 19)
      c.strokeStyle = '#bdeaff'
      for (let i = 0; i < 5; i++) c.strokeRect(x + width * 0.18 + i * width * 0.16, y - 23, 1, height + 20)
      c.fillStyle = '#fdf7d6'
      c.fillRect(x + 7, y + 1, width - 14, 8)
    } else if (special === 2) {
      c.strokeStyle = '#d2f6ff'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(x, y - 90)
      c.lineTo(x, base)
      c.moveTo(x + 33, y - 78)
      c.lineTo(x + 33, y)
      c.moveTo(x + width, base)
      c.lineTo(x + width, y + 92)
      c.lineTo(x, y)
      for (let n = 0; n < 4; n++) {
        c.moveTo(x, y + n * 95)
        c.lineTo(x + width, y + (n + 1) * 95)
        if (n > 0) {
          c.moveTo(x + width, y + n * 95)
          c.lineTo(x, y + (n + 1) * 95)
        }
      }
      c.stroke()
    } else if (special === 3) {
      c.strokeStyle = '#f77c98'
      c.lineWidth = 6
      c.strokeRect(x + 2, y + 2, width - 4, height)
      c.fillStyle = '#ffc6b3'
      for (let i = 0; i < 8; i++) c.fillRect(x, y + i * 22, width, 5)
    }
  }
  for (let x = 0; x < w; x += 29) tower(x, 28 + rnd() * 23, 64 + rnd() * 145, '#2d4180')
  for (let x = 0; x < w; x += 52) tower(x, 42 + rnd() * 44, 78 + rnd() * 199, '#182854')
  tower(235, 82, 338, '#162452', 3)
  tower(443, 100, 480, '#192856', 1)
  tower(678, 78, 293, '#132851', 3)
  tower(1060, 94, 388, '#182c66', 2)
  tower(1388, 79, 305, '#253479', 1)
  tower(1510, 99, 388, '#1e3161', 3)
  c = canvas(w, h)
  const near = c.canvas
  for (let x = 0; x < w; x += 45) tower(x, 45 + rnd() * 32, 25 + rnd() * 96, '#101d41')
  c.fillStyle = gradient(
    c,
    base,
    h - base,
    night ? '#2a4587' : sky[2],
    night ? '#0b2862' : phase === 'day' ? '#2782b5' : '#514f87'
  )
  c.fillRect(0, base, w, h - base)
  for (let x = 0; x < w; x += 7) disk(c, x, base - rnd() * 7, 2 + rnd() * 2, '#ffde89')
  for (let x = 0; x < w; x += 17) {
    const col = ['#ffcf77', '#56baff', '#ff8288', '#c69aff'][Math.floor(rnd() * 4)]
    const len = 25 + rnd() * 255
    for (let i = 0; i < len; i += 5) {
      c.globalAlpha = rnd() * (1 - i / len) * 0.88
      c.fillStyle = col
      c.fillRect(x + rnd() * 16 - 8, base + i, rnd() * 27, 2 + rnd() * 3)
    }
  }
  c.globalAlpha = 1
  return { far, near, sky, floors }
}
export function junk(c) {
  // A red-sailed junk in Victoria Harbour.
  c.fillStyle = '#0b173b'
  c.beginPath()
  c.moveTo(798, 787)
  c.lineTo(916, 787)
  c.lineTo(897, 803)
  c.lineTo(814, 803)
  c.fill()
  for (const [x, y] of [
    [808, 711],
    [848, 680],
    [893, 729]
  ]) {
    c.fillStyle = '#f06c50'
    c.beginPath()
    c.moveTo(x, 778)
    c.quadraticCurveTo(x + 16, 747, x + 7, y)
    c.quadraticCurveTo(x + 42, y + 28, x + 35, 778)
    c.fill()
  }
  c.fillStyle = '#ffd893'
  c.fillRect(812, 782, 86, 5)
}
export function carpet() {
  const c = canvas(1024, 1024),
    rnd = random(386)
  disk(c, 512, 512, 510, '#182c51')
  for (const [r, col, width] of [
    [501, '#deb074', 9],
    [489, '#ba8959', 3],
    [449, '#e9bf81', 5],
    [437, '#d6a467', 2],
    [395, '#456281', 2],
    [335, '#405979', 3]
  ]) {
    c.beginPath()
    c.arc(512, 512, r, 0, Math.PI * 2)
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  c.translate(512, 512)
  for (let i = 0; i < 52; i++) {
    c.rotate((2 * Math.PI) / 52)
    star(c, 0, -470, 12, '#efc881', 4, 0.37)
    disk(c, 28, -469, 2.5, '#f1bf79')
  }
  for (let i = 0; i < 16; i++) {
    c.rotate(Math.PI / 8)
    star(c, 0, -365, i % 2 ? 14 : 26, '#f4cd84')
    disk(c, 53, -367, 4, '#ebcf92')
  }
  for (let i = 0; i < 86; i++) {
    c.rotate(1.5)
    star(c, 0, 45 + rnd() * 271, 3 + rnd() ** 3 * 16, i % 2 ? '#e1b574' : '#7691aa')
  }
  c.rotate(0.24)
  disk(c, 0, 0, 160, '#ebc282')
  disk(c, 47, -36, 142, '#182c51')
  star(c, 53, -69, 51, '#ffda96')
  star(c, 110, 6, 20, '#ffda96')
  return texture(c)
}
export function printArt(type) {
  const c = canvas(512, 384)
  if (type === 'art') {
    c.fillStyle = gradient(c, 0, 384, '#14305f', '#eb8b62', '#ffd675')
    c.fillRect(0, 0, 512, 384)
    disk(c, 338, 119, 61, '#ffdf92')
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#875065', '#36446b', '#142849'][i]
      c.beginPath()
      c.moveTo(0, 384)
      for (let x = 0; x <= 550; x += 40)
        c.lineTo(x, 189 + i * 62 + Math.sin(x * 0.016 + i * 2) * 51 - Math.sin(x * 0.031) * 14)
      c.lineTo(512, 384)
      c.fill()
    }
  } else {
    c.fillStyle = '#b46e47'
    c.fillRect(0, 0, 512, 384)
    for (const [x, y, color, r] of [
      [90, 48, '#fff2ce', -0.16],
      [260, 77, '#f9db79', 0.14],
      [80, 234, '#efa08e', 0.13],
      [338, 184, '#fbf5dc', -0.14]
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(r)
      c.fillStyle = color
      c.fillRect(-42, -5, 147, 157)
      if ((color.startsWith('#f') && color.endsWith('e') && y < 90) || x === 338) {
        c.fillStyle = x === 338 ? '#477083' : '#344d82'
        c.fillRect(-30, 7, 123, 109)
        disk(c, 22, 53, 22, '#ffcc77')
        disk(c, 68, 115, 44, '#72b792')
      } else {
        c.fillStyle = '#85504c'
        for (let i = 0; i < 4; i++) c.fillRect(-23, 34 + i * 23, 88 - (i % 2) * 35, 5)
      }
      disk(c, 25, 3, 11, '#943a2c')
      c.restore()
    }
  }
  return texture(c)
}
