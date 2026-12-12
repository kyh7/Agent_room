import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvas, texture } from './art.js'

const materials = new Map(),
  geometry = new Map()
function shared(key, make) {
  if (!geometry.has(key)) geometry.set(key, make())
  return geometry.get(key)
}
export function mat(color, extra = {}) {
  if (color?.isMaterial) return color
  const key = color + JSON.stringify(extra)
  if (!materials.has(key))
    materials.set(key, new T.MeshStandardMaterial({ color, roughness: 0.72, ...extra }))
  return materials.get(key)
}
export function flat(color) {
  return new T.MeshBasicMaterial({ color })
}
export function add(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function group(p, ...pos) {
  return add(p, new T.Group(), ...pos)
}
export function mesh(p, geo, col, ...pos) {
  const obj = new T.Mesh(geo, mat(col))
  obj.castShadow = !obj.material.transparent && !obj.material.isMeshBasicMaterial
  obj.receiveShadow = true
  return add(p, obj, ...pos)
}
export function box(p, c, w, h, d, x, y, z, r = 0.035, s = 2) {
  const g = shared(['b', w, h, d, r, s].join(), () =>
    r ? new RoundedBoxGeometry(w, h, d, s, r) : new T.BoxGeometry(w, h, d)
  )
  return mesh(p, g, c, x, y, z)
}
export function ball(p, c, w, h, d, x, y, z, n = 18) {
  const m = mesh(
    p,
    shared('s' + n, () => new T.SphereGeometry(1, n, Math.max(8, (n * 0.65) | 0))),
    c,
    x,
    y,
    z
  )
  m.scale.set(w, h, d)
  return m
}
export function cyl(p, c, top, bottom, height, x, y, z, n = 26) {
  return mesh(
    p,
    shared(['c', top, bottom, height, n].join(), () => new T.CylinderGeometry(top, bottom, height, n)),
    c,
    x,
    y,
    z
  )
}
export function ring(p, c, r, t, x, y, z, lay = false) {
  const a = mesh(
    p,
    shared(['t', r, t].join(), () => new T.TorusGeometry(r, t, 8, 48)),
    c,
    x,
    y,
    z
  )
  if (lay) a.rotation.x = Math.PI / 2
  return a
}
export function line(p, c, points, t = 0.02, loop = false, n = 18) {
  const curve = new T.CatmullRomCurve3(
    points.map((v) => new T.Vector3(...v)),
    loop
  )
  return mesh(p, new T.TubeGeometry(curve, n, t, 7, loop), c, 0, 0, 0)
}
export function plane(p, c, w, h, x, y, z) {
  return mesh(
    p,
    shared(['p', w, h].join(), () => new T.PlaneGeometry(w, h)),
    c,
    x,
    y,
    z
  )
}
export function star3(p, c, r, x, y, z, points = 5) {
  const shape = new T.Shape()
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points,
      t = i % 2 ? r * 0.48 : r
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * t, Math.cos(a) * t)
  }
  shape.closePath()
  return mesh(
    p,
    new T.ExtrudeGeometry(shape, {
      depth: r * 0.14,
      bevelSize: r * 0.095,
      bevelThickness: r * 0.1,
      bevelSegments: 3
    }),
    c,
    x,
    y,
    z
  )
}
function soft(halo) {
  const c = canvas(128, 128)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of halo
    ? [
        [0, 1],
        [0.12, 0.6],
        [0.28, 0.25],
        [0.62, 0.06],
        [1, 0]
      ]
    : [
        [0, 1],
        [0.46, 0.79],
        [0.75, 0.31],
        [1, 0]
      ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return texture(c)
}
const haze = soft(true),
  shade = soft(false)
export function glow(p, color, size, x, y, z, opacity = 0.64) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: haze,
      color,
      blending: T.AdditiveBlending,
      opacity,
      transparent: true,
      depthWrite: false
    })
  )
  s.scale.setScalar(size)
  s.userData.glow = opacity
  return add(p, s, x, y, z)
}
export function shadow(p, w, d, x = 0, z = 0, a = 0.62, y = 0.015) {
  const m = new T.MeshBasicMaterial({
    map: shade,
    color: '#230d19',
    transparent: true,
    opacity: a,
    depthWrite: false
  })
  const b = plane(p, m, w, d, x, y, z)
  b.rotation.x = -Math.PI / 2
  b.userData.skip = true
  return b
}
export function light(p, x, y, z, power, range, color = 0xffb551) {
  const l = add(p, new T.PointLight(color, power, range, 1.6), x, y, z)
  l.userData.power = power
  return l
}
// Bake static opaque parts of each model into one vertex-coloured mesh.
const brass = new Set(['efb455', 'e9aa56', 'df9b56'])
const ceramic = new Set(['e9c9a1', '21786b', '4a999b', '60a9a6', '4a93aa'])
const textile = new Set([
  'fff4d8',
  'f9ecd5',
  '385681',
  '223359',
  '304c80',
  '385888',
  '476a9e',
  '4469a0',
  'ffc156',
  'ffdda0'
])
function finish(m) {
  const hex = m.color.getHexString()
  if (brass.has(hex)) return { roughness: 0.32, metalness: 0.48 }
  if (ceramic.has(hex)) return { roughness: 0.24 }
  if (textile.has(hex)) return { roughness: 1, emissive: 0x080914 }
  return { roughness: 0.68 }
}
export function batch(parent) {
  parent.updateWorldMatrix(true, true)
  const inv = parent.matrixWorld.clone().invert(),
    batches = new Map(),
    removed = []
  parent.traverse((o) => {
    if (
      !o.isMesh ||
      o.userData.moving ||
      o.material.transparent ||
      o.material.map ||
      o.material.isMeshBasicMaterial ||
      o.material.vertexColors
    )
      return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    const count = g.attributes.position.count,
      colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) o.material.color.toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    const baked = mat('#ffffff', { vertexColors: true, ...finish(o.material) })
    if (!batches.has(baked)) batches.set(baked, [])
    batches.get(baked).push(g)
    removed.push(o)
  })
  removed.forEach((o) => o.removeFromParent())
  for (const [baked, parts] of batches) {
    mesh(parent, mergeGeometries(parts), baked, 0, 0, 0)
    parts.forEach((g) => g.dispose())
  }
  return parent
}
