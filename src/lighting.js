import * as T from 'three'
import { D, clamp, world } from './layout.js'
import { random } from './art.js'

const { smoothstep, lerp } = T.MathUtils
// Slopes measured in room coordinates, relative to the window plane.
const keys = [
  // hour, lateral, height, daylight, warmth, room lamps
  [0, -0.21, 0.58, 0, 0, 0.72],
  [1, -0.24, 0.58, 0, 0, 0.52],
  [5.55, -0.33, 0.55, 0, 0, 0.52],
  [6, -0.47, 0.42, 0.24, 0.88, 0.45],
  [7, -0.47, 0.48, 0.62, 0.8, 0.21],
  [8, -0.39, 0.57, 0.86, 0.34, 0.06],
  [12, -0.03, 1.04, 1, 0, 0.02],
  [15, 0.28, 0.86, 0.98, 0.08, 0.04],
  [16, 0.37, 0.7, 0.93, 0.27, 0.1],
  [17.85, 0.5, 0.45, 0.61, 1, 0.52],
  [18.5, 0.53, 0.36, 0.32, 0.9, 0.79],
  [19.2, 0.38, 0.48, 0.09, 0.14, 0.96],
  [20, 0.26, 0.58, 0, 0, 1],
  [23, 0.01, 0.58, 0, 0, 1],
  [24, -0.21, 0.58, 0, 0, 0.72]
]
export function solar(hour) {
  const i = keys.findIndex((k, i) => i && hour <= k[0])
  const a = keys[i - 1],
    b = keys[i]
  const u = (hour - a[0]) / (b[0] - a[0])
  const [, x, y, day, gold, lamps] = a.map((n, j) => lerp(n, b[j], u))
  return { x, y, day, gold, lamps }
}
const overcast = { clear: 0, cloudy: 0.66, rain: 0.72, storm: 0.92, snow: 0.48, fog: 0.78 }
function aperture(scene, back) {
  // The scenic canvas is opaque. Cast a separate, invisible silhouette, including
  // the upper lintel so that sunlight cannot spill over the cutaway wall.
  back.traverse((m) => (m.castShadow = false))
  const mask = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide })
  for (const [x, y, w, h] of [
    [-12.69, 4, 20, 30],
    [12.69, 4, 20, 30],
    [0, 11.37, 6, 20],
    [0, -11.37, 6, 20],
    [-0.812, 0, 0.1, 2.76],
    [0.812, 0, 0.1, 2.76],
    [0, 0.856, 5.51, 0.086]
  ]) {
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), mask)
    panel.position.set(0.16 + x, 3.187 + y, -D / 2 + 0.22)
    panel.castShadow = true
    scene.add(panel)
  }
}
function dust(scene) {
  const rnd = random(937),
    a = new Float32Array(78 * 3)
  const seeds = Array.from({ length: a.length / 3 }, () => [
    rnd() * 5 - 2.5,
    rnd() * 2.5 + 1.95,
    rnd(),
    rnd() * 6
  ])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(a, 3))
  const points = new T.Points(
    g,
    new T.PointsMaterial({
      size: 1.85,
      sizeAttenuation: false,
      color: 0xffe5a3,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  )
  points.frustumCulled = false
  scene.add(points)
  return (s, t, level) => {
    points.visible = level > 0.02
    if (!points.visible) return
    points.material.opacity = 0.68 * level
    seeds.forEach(([x, y, r, k], i) => {
      const d = 0.2 + Math.min(7, (y - 0.48) / s.y) * (r * 0.91 + 0.04 * Math.sin(k + t * 0.24))
      a.set(
        [
          0.16 + x - d * s.x + 0.09 * Math.cos(t * 0.45 + k),
          y - d * s.y + 0.12 * Math.sin(k + t * 0.32),
          d - 4.5
        ],
        i * 3
      )
    })
    g.attributes.position.needsUpdate = true
  }
}
function edge(cloud) {
  const rim = { value: new T.Color(0) }
  cloud.material.onBeforeCompile = (shader) => {
    shader.uniforms.rim = rim
    shader.fragmentShader =
      'uniform vec3 rim;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight += rim * pow(1.0-abs(dot(normal, geometryViewDir)), 2.6);\n#include <opaque_fragment>'
      )
  }
  return rim.value
}
export function lighting(scene, room, renderer, objects, bule, data, camera) {
  const hemi = new T.HemisphereLight(0xeafbff, 0xe5c6ca)
  const fill = new T.DirectionalLight()
  fill.position.set(4, 9, 5)
  const sun = new T.DirectionalLight()
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 38 })
  sun.shadow.mapSize.set(data.settings.eco ? 1024 : 2048, data.settings.eco ? 1024 : 2048)
  sun.shadow.normalBias = 0.014
  sun.shadow.bias = -0.00013
  sun.shadow.radius = 3
  aperture(scene, room.back)
  const city = new T.PointLight(0x659aff, 3, 6, 1.5)
  city.position.set(0.18, 3.35, -4.2)
  const warmth = new T.PointLight(0xffb562, 4, 11, 1.5)
  warmth.position.set(-1, 4.5, 1.7)
  scene.add(sun, fill, hemi, city, warmth)
  const cloud = bule.p.getObjectByName('cloud'),
    rim = edge(cloud),
    lens = bule.p.getObjectByName('monocle')
  cloud.castShadow = true
  const particles = dust(scene)
  const lastPosition = new T.Vector3(),
    tint = new T.Color(),
    direction = new T.Vector3(),
    lensDir = new T.Vector3(),
    camDir = new T.Vector3()
  const reflection = bule.p.getObjectByName('reflection')
  let env,
    fixtures = [],
    lastShadow = -1
  function quality() {
    const size = data.settings.eco ? 1024 : 2048
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      renderer.shadowMap.needsUpdate = true
    }
  }
  function sync() {
    fixtures = []
    for (const o of objects.values()) {
      const type = o.userData.item.type
      const parts = []
      o.traverse((m) => {
        if (m.isPointLight) {
          m.visible = true
          if (type === 'bed') {
            const pos = world({ x: 0, z: -0.8 }, o.userData.item)
            m.userData.secondary = data.items.some(
              (i) => i.type === 'nightLamp' && Math.hypot(i.x - pos.x, i.z - pos.z) < 3
            )
          }
        } else if (!m.isSprite && !(m.userData.owned && m.name !== 'steam')) return
        if (m.material && !m.isSprite) m.userData.lit ??= m.material.color.clone()
        parts.push(m)
      })
      if (parts.length) fixtures.push({ o, type, parts })
    }
  }
  function update(dt, t, sky, night = false) {
    const settings = data.settings
    const target = solar(night ? 1.5 : sky.solarHour)
    target.cover = overcast[sky.weather] ?? 0
    target.snow = Number(sky.weather === 'snow')
    target.sleep = Number(night || bule.intent === 'sleep')
    target.read = Number(['read', 'study', 'focus'].includes(bule.intent))
    if (!env) env = { ...target }
    const s = env
    for (const k in target) s[k] = lerp(s[k], target[k], 1 - Math.exp(-dt * (k === 'sleep' ? 0.83 : 1.56)))
    const shadowing = settings.motion
      ? 0.18 * smoothstep(Math.sin(0.084 * t) + 0.45 * Math.cos(0.167 * t), 0.34, 1.4)
      : 0
    s.beam = lerp(s.beam ?? Number(settings.sunlight), Number(settings.sunlight), 1 - Math.exp(-dt * 2))
    const direct = s.beam * (1 - s.cover) ** 2 * (1 - shadowing)
    const day = s.day * (1 - 0.44 * s.cover) * (1 - 0.38 * shadowing)
    const auto = settings.smartLights
    const power = auto ? s.lamps * (1 - s.sleep) : Number(settings.lights)
    s.power = lerp(s.power ?? power, power, 1 - Math.exp(-dt * 2.1))
    const warm = s.power
    hemi.color
      .set(0x94adff)
      .lerp(tint.set(0xe5f4ff), s.day)
      .lerp(tint.set(0xffd5c3), s.gold * 0.74)
      .lerp(tint.set(0x9cb8f8), s.cover * 0.52)
      .lerp(tint.set(0xffe2ce), warm * 0.37)
    hemi.intensity = 0.58 + day * 0.85 + warm * 0.38
    fill.color
      .set(0x92baff)
      .lerp(tint.set(0xfff7f0), s.day)
      .lerp(tint.set(0xffc693), s.gold * 0.8)
      .lerp(tint.set(0xffe2bf), warm * 0.77)
    fill.intensity = 0.55 + day * 0.82 + warm * 0.61
    warmth.intensity = warm * 7
    city.intensity = (1 - s.day) * 3.5
    sun.color.set(0x7faeff).lerp(tint.set(0xfff3d1), s.day).lerp(tint.set(0xff9e47), s.gold)
    sun.intensity = direct * (0.47 + 2.2 * s.day + s.gold * 0.62)
    direction.set(s.x, s.y, -1).normalize().multiplyScalar(16)
    const moved = lastPosition.distanceTo(bule.p.position) > 0.04
    if (
      (sun.position.distanceTo(direction) > 0.002 || (moved && direct > 0.15)) &&
      t - lastShadow > 0.072
    ) {
      lastPosition.copy(bule.p.position)
      sun.position.copy(direction)
      renderer.shadowMap.needsUpdate = true
      lastShadow = t
    }
    particles(s, t, settings.motion ? s.day * direct : 0)
    const p = bule.p.position,
      d = p.z + 4.58
    const inside =
      (1 - smoothstep(Math.abs(p.x + d * s.x - 0.16), 2.45, 3.15)) *
      (1 - smoothstep(Math.abs(p.y + d * s.y - 3.187), 1.2, 1.85))
    rim.set(0x81b5ff).multiplyScalar((1 - s.day) * (1 - smoothstep(d, 1, 4)) * 0.68)
    rim.add(tint.copy(sun.color).multiplyScalar(inside * s.day * direct * 0.64))
    cloud.material.emissiveIntensity = 0.23 + 0.14 * warm - 0.085 * s.sleep
    const incidence = lens.getWorldDirection(lensDir).dot(camera.getWorldDirection(camDir))
    reflection.material.opacity = 0.11 + 0.51 * incidence ** 8
    reflection.position.x = -0.07 + 0.09 * (1 - Math.abs(incidence))
    lens.material.opacity = 0.06 + 0.15 * Math.pow(Math.abs(incidence), 10)
    for (const { o, type, parts } of fixtures) {
      const bed = type === 'bed' || type === 'nightLamp',
        desk = type === 'lamp'
      const goal = !auto
        ? Number(settings.lights)
        : bed
          ? Math.max(s.sleep, 0.56 * s.lamps)
          : desk
            ? Math.max(s.read * (1 - s.sleep), power)
            : power
      const level = (o.userData.level = lerp(o.userData.level ?? goal, goal, 1 - Math.exp(-dt * 2)))
      const flicker =
        settings.motion && type === 'candle'
          ? 0.08 * Math.sin(t * 7 + o.id) + 0.045 * Math.sin(t * 11.2)
          : 0
      for (const m of parts) {
        const twinkle =
          settings.motion && (type === 'tree' || type === 'garland')
            ? 0.91 + 0.09 * Math.sin(t * (0.55 + (m.id % 17) * 0.043) + m.id * 3.8)
            : 1
        if (m.isPointLight) {
          m.intensity =
            m.userData.power *
            level *
            (1 + flicker) *
            (desk ? 1 + 0.21 * s.read : 1) *
            (m.userData.secondary ? 0.12 : 1)
          m.color.set(bed ? 0xffa352 : 0xffbf69).lerp(tint.set(0xffa14a), s.snow * 0.72)
        } else if (m.isSprite) m.material.opacity = m.userData.glow * level * twinkle * (1 + flicker)
        else {
          m.material.color.copy(m.userData.lit).multiplyScalar(0.15 + 0.85 * level * twinkle)
          if (m.name === 'flame') {
            m.scale.y = 0.105 * level * (1 + flicker)
            m.rotation.z = flicker * 1.4
          }
        }
      }
    }
  }
  return { sync, update, quality }
}
