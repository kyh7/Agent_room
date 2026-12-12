import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { mesh } from './shapes.js'

// The fold, piping and embroidery share one surface deformation in bed coordinates.
// Sample the flat faces too, so the middle can arch while the sides stay tucked in.
function padded(width, height, depth, radius, y, z) {
  const geo = new T.BoxGeometry(width, height, depth, 48, 8, Math.max(4, Math.ceil(depth * 23)))
  const position = geo.attributes.position
  const core = new T.Vector3(width, height, depth).multiplyScalar(0.5).subScalar(radius)
  const low = core.clone().negate(),
    center = new T.Vector3(),
    point = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    center.copy(point).clamp(low, core)
    if (!point.equals(center)) point.sub(center).setLength(radius).add(center)
    position.setXYZ(i, point.x, y + point.y, z + point.z)
  }
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  return mergeVertices(geo)
}

function stitch(x, z, r) {
  const points = [x, 1.079, z],
    indices = []
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      length = i % 2 ? r * 0.47 : r
    points.push(x + Math.sin(a) * length, 1.054, z + Math.cos(a) * length)
    indices.push(0, i + 1, ((i + 1) % 8) + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  return geo
}

function drape(geo) {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const across = x / 0.715
    const width = Math.exp(-0.56 * across ** 2 - 0.79 * across ** 6)
    const along = 1 - T.MathUtils.smoothstep(z, -0.45, 1.53)
    const depth = z + (0.065 + 0.29 * width) * along
    const mound = Math.exp(-(((depth + 0.2) / 0.78) ** 2)) * width
    const fold = 0.018 * along * Math.sin(15 * x + depth * 2) * Math.sin(x * 5)
    const rise = (0.755 * mound + fold) * T.MathUtils.smoothstep(y, 0.66, 1.018)
    pos.setXYZ(i, x, y + rise, depth)
  }
  geo.computeVertexNormals()
  return geo
}

export function makeQuilt(parent) {
  const parts = []
  function add(geo, color) {
    const tint = new T.Color(color)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  add(padded(2.12, 0.39, 2.16, 0.18, 0.85, 0.63), '#354e8a')
  add(padded(2.13, 0.33, 0.36, 0.13, 0.958, -0.33), '#84aadc')
  add(padded(2.08, 0.045, 0.05, 0.02, 1.113, -0.22), '#efb455')
  for (let j = 0; j < 3; j++)
    for (let k = -1; k <= 1; k++)
      add(
        stitch(k * 0.58, 0.13 + j * 0.514, k === 0 && j === 1 ? 0.19 : 0.083),
        (k + j) % 2 ? '#ffe5b1' : '#efb455'
      )
  const geo = mergeGeometries(parts)
  geo.computeVertexNormals()
  const raised = drape(geo.clone())
  geo.morphAttributes.position = [raised.attributes.position]
  geo.morphAttributes.normal = [raised.attributes.normal]
  const quilt = mesh(
    parent,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    0,
    0,
    0
  )
  quilt.name = 'quilt'
  return quilt
}
