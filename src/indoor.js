import { canvas, texture, background } from './art.js'

export function backdrop(scene, width, height) {
  scene.background?.dispose()
  const w = Math.round(width * 1.25),
    h = Math.round(height * 1.25)
  const layers = {},
    c = canvas(w, h)
  const map = texture(c)
  scene.background = map
  let key = ''
  return (weights) => {
    const next = ['night', 'dawn', 'day', 'dusk']
      .map((k) => [k, Math.round(weights[k] * 255)])
      .filter(([, v]) => v)
    const cover = Math.round(
      255 *
        (0.18 * weights.cloudy +
          0.22 * weights.wet +
          0.18 * weights.storm +
          0.14 * weights.fog +
          0.08 * weights.snow)
    )
    if (key === String(next) + ':' + cover) return
    key = String(next) + ':' + cover
    let sum = 0
    for (const [name, v] of next) {
      layers[name] ??= background(w, h, name).image
      c.globalAlpha = v / (sum += v)
      c.drawImage(layers[name], 0, 0)
    }
    c.globalAlpha = cover / 255
    c.fillStyle = '#475a7b'
    c.fillRect(0, 0, w, h)
    map.needsUpdate = true
  }
}
export function indoor(objects, sky, settings, dt, time) {
  const seconds = settings.fixedMinute < 0 ? (Date.now() % 60000) / 1000 : 0
  const t = settings.motion ? time : 0
  for (const o of objects.values()) {
    const type = o.userData.item.type
    if (!['clock', 'mug', 'tree', 'book', 'globe', 'fern', 'plant', 'flowers'].includes(type)) continue
    const info = o.userData
    info.hot ??= Date.now()
    const heat = Math.exp(Math.min(0, info.hot - Date.now()) / 395000)
    const breeze = Math.max(0, Math.sin(t * (0.17 + 0.013 * (o.id % 9)) + o.id * 1.66)) ** 3
    o.traverse((m) => {
      const u = m.userData
      switch (m.name) {
        case 'seconds':
          m.rotation.z = (-seconds * Math.PI) / 30
          break
        case 'minutes':
          m.rotation.z = (-((sky.minute % 60) + seconds / 60) * Math.PI) / 30
          break
        case 'hours':
          m.rotation.z = (-(sky.hour + seconds / 3600) * Math.PI) / 6
          break
        case 'earth':
          if (u.speed > 0.005) {
            m.rotation.y += u.speed * dt
            u.speed *= Math.exp(-dt * 0.71)
          }
          break
        case 'ornament':
          u.anchor ??= m.position.x
          m.position.x = u.anchor + 0.023 * breeze * Math.sin(t * (1.25 + (m.id % 7) * 0.07) + m.id)
          break
        case 'leaf':
          u.base ??= m.rotation.z
          m.rotation.z = u.base + 0.07 * breeze * Math.sin(t * (0.78 + 0.059 * (m.id % 9)) + m.id)
          break
        case 'paper':
          m.rotation.z = 0.126 + 0.09 * breeze * Math.sin(t * 1.21 + o.id) ** 2
          break
        case 'steam': {
          const k = (t * (0.33 + 0.074 * u.offset) + u.offset) % 1
          m.position.set(
            0.024 * Math.sin(t * 2 + k * 7 + o.id) + k * 0.125 * (u.offset - 0.38),
            0.339 + k * 0.48,
            0.042 * k * Math.cos(t + k)
          )
          m.scale.set(0.012 + 0.023 * k, 0.045 + 0.042 * k, 0.018 + 0.017 * k)
          m.material.opacity = 0.255 * heat * Math.sin(k * Math.PI)
          break
        }
      }
    })
  }
}
