import * as T from 'three'

// Two short bursts, all paper strips drawn in one call. Simulate in the
// camera plane so the arc frames the character at any viewing angle.
export function celebration(scene) {
  const palette = [0xffcb52, 0xff8099, 0x72f4d3, 0x99caff, 0xe0a2ff, 0xfff5d5]
  const paper = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      depthWrite: false,
      depthTest: false,
      transparent: true
    }),
    112
  )
  paper.name = 'confetti'
  paper.visible = false
  paper.frustumCulled = false
  paper.renderOrder = 10
  scene.add(paper)
  const piece = new T.Object3D()
  const strips = Array.from({ length: paper.count }, (_, i) => {
    paper.setColorAt(i, new T.Color(palette[i % palette.length]))
    return {
      side: i % 2 ? 1 : -1,
      delay: (i < 64 ? 0.17 : 1.02) + Math.random() * 0.17,
      vx: Math.random() * 5.4 - 3.9,
      vy: 4.2 + Math.random() * 3.5,
      spin: Math.random() * 8 + 5,
      size: 0.045 + 0.06 * Math.random()
    }
  })
  let elapsed = 0
  return (active, dt, camera, position, pixel) => {
    if (!active) {
      elapsed = 0
      paper.visible = false
      return
    }
    elapsed += dt
    if (elapsed > 3.4) {
      paper.visible = false
      return
    }
    paper.visible = true
    // Anchor the launch in space so the paper falls independently of the jumps.
    if (elapsed < 0.17 || elapsed === dt) paper.position.copy(position)
    paper.quaternion.copy(camera.quaternion)
    const size = T.MathUtils.clamp(58 / pixel, 0.74, 1.9)
    paper.scale.setScalar(size)
    strips.forEach(({ side, delay, vx, vy, spin, size }, i) => {
      const t = elapsed - delay
      const fade = T.MathUtils.clamp((2.1 - t) * 2, 0, 1)
      if (t < 0 || !fade) piece.scale.setScalar(0)
      else {
        const arc = (1 - Math.exp(-1.45 * t)) / 1.45
        piece.position.set(
          side * (1.48 + vx * arc + 0.13 * Math.sin(spin * t)),
          -0.32 + vy * t - 4.15 * t * t,
          0
        )
        piece.rotation.set(t * spin, i + t * 3, i + t * spin * 0.72)
        piece.scale.set(size * fade, size * fade * 1.84, 1)
      }
      piece.updateMatrix()
      paper.setMatrixAt(i, piece.matrix)
    })
    paper.instanceMatrix.needsUpdate = true
  }
}
