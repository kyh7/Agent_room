import { disk, random, gradient } from './art.js'
import * as T from 'three'
import { box } from './shapes.js'

export function glassWeather(scene, window) {
  const rand = random(574),
    flash = new T.PointLight(0xc7ddff, 0, 12, 1.42)
  flash.position.set(0.1, 3.8, -3.85)
  scene.add(flash)
  const snow = box(
    window,
    new T.MeshStandardMaterial({ color: 0xeafaff, transparent: true, opacity: 0 }),
    5.55,
    0.09,
    0.24,
    0,
    -1.37,
    0.33,
    0.044
  )
  const rain = { visible: false }
  let lastStrike = -1,
    delay = 0,
    depth = 0
  const drops = Array.from({ length: 128 }, () => ({
    x: rand() * 1800,
    y: rand() * 900,
    r: 2 + rand() * 5,
    s: rand() * 7,
    v: 0,
    trail: 0
  }))
  const flakes = Array.from({ length: 209 }, (_, i) => ({
    x: rand() * 1800,
    y: rand() * 900,
    r: 1.3 + rand() * 2 + (i % 3) * 1.7,
    v: 31 + rand() * 45 + (i % 3) * 29
  }))
  function reset(d) {
    Object.assign(d, { x: rand() * 1800, y: -rand() * 85, r: 1.9 + rand() * 4.9, v: 0, trail: 0 })
  }
  function update(dt, env, settings, feedback) {
    depth = T.MathUtils.damp(depth, env.snow, env.snow > depth ? 0.08 : 0.7, dt)
    snow.visible = depth > 0.004
    snow.scale.y = 0.1 + depth
    snow.material.opacity = depth
    rain.visible = env.wet > 0.002
    // Shared with BannerWeather. Use wall time so a sleeping tab rejoins the same flash.
    const seconds = Date.now() / 1000
    const cycle = Math.floor(seconds / 27)
    const elapsed = seconds % 27
    if (env.storm > 0.7 && elapsed < 0.6 && lastStrike !== cycle) {
      lastStrike = cycle
      delay = 1.4 + Math.random() * 2.2
    }
    if (env.storm <= 0.7) delay = 0
    if (delay > 0 && (delay -= dt) <= 0) feedback.thunder()
    const strike = settings.lightning && env.storm > 0.7 ? Math.exp(-elapsed * 4.8) : 0
    flash.intensity = 13 * strike
    env.flash = strike
  }
  function draw(c, env, t, dt) {
    const gust = Math.sin(t * 0.64) + 0.76 * Math.cos(t * 0.89)
    if (env.snow > 0.001) {
      for (const [i, f] of flakes.entries()) {
        f.x = (1800 + f.x + dt * (Math.sin(t * 0.8 + i) * 16 + gust * f.v * 0.31)) % 1800
        f.y = (f.y + dt * f.v) % 900
        c.globalAlpha = env.snow * (0.46 + (i % 3) * 0.19)
        if (i % 3 === 2) disk(c, f.x, f.y, f.r * 1.6, '#fff5')
        disk(c, f.x, f.y, f.r, '#fff')
      }
      c.globalAlpha = env.snow * 0.54
      c.fillStyle = gradient(
        c,
        0,
        900,
        '#d6efff',
        '#dfedff00',
        '#fff0',
        '#fff0',
        '#fff0',
        '#fff0',
        '#dfedff00',
        '#d5f3ff'
      )
      c.fillRect(0, 0, 1800, 900)
      const frost = random(97)
      for (let i = 0; i < 1200; i++)
        disk(
          c,
          frost() * 1800,
          i % 2 ? 900 - frost() ** 3 * 71 : frost() ** 3 * 58,
          1 + frost() * 4,
          '#ebfdff88'
        )
    }
    if (rain.visible) {
      c.globalAlpha = env.wet * 0.32
      c.strokeStyle = '#d4ecff'
      c.lineWidth = 2
      c.beginPath()
      for (const [i, f] of flakes.entries()) {
        const x = (i * 947.3) % 1800,
          y = ((i * 53.67 + t * (855 + f.v * 3)) % 960) - 40
        c.moveTo(x, y)
        c.lineTo(x - 6 - env.storm * 15 + gust * 3, y + 37)
      }
      c.stroke()
      for (const [i, d] of drops.entries()) {
        if (dt) {
          d.v = T.MathUtils.damp(
            d.v,
            Math.max(0, Math.sin(d.s + t * 0.93) + d.r * 0.115 - 0.6) * d.r * 12,
            2.1,
            dt
          )
          d.y += d.v * dt
          d.trail = Math.min(86, d.trail * Math.exp(-dt) + d.v * dt)
          if (d.y > 930) reset(d)
          if (d.y > 0)
            for (let j = 0; j < i; j++) {
              const e = drops[j]
              if (Math.abs(e.x - d.x) > e.r + d.r || Math.abs(e.y - d.y) > 1.28 * (e.r + d.r)) continue
              d.r = Math.min(13, Math.hypot(d.r, e.r))
              d.v += 30
              reset(e)
            }
        }
        const { x, y, r, trail } = d
        c.globalAlpha = env.wet * 0.83
        c.fillStyle = gradient(c, y - trail, trail + 1, '#dbf3ff00', '#d1e9ff52')
        c.fillRect(x - r * 0.3, y - trail, r * 0.66, trail)
        c.beginPath()
        c.ellipse(x, y, r, r * 1.26, 0, 0, Math.PI * 2)
        c.fillStyle = gradient(c, y - r, r * 2, '#14234888', '#8ab2ec33', '#e0f7ffbe')
        c.fill()
        disk(c, x - r * 0.32, y - r * 0.55, r * 0.29, '#ffffffee')
      }
    }
    c.globalAlpha = 1
  }
  return { snow, rain, update, draw }
}
