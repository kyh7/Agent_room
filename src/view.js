import { frameRate } from './cadence.js'
import { director } from './director.js'
import { celebration } from './celebration.js'
import { climate } from './life.js'
import * as T from 'three'
import { W, D, H, clamp, initialCamera, catalog, angle } from './layout.js'
import { model } from './models.js'
import { makeRoom } from './room.js'
import { lighting } from './lighting.js'
import { backdrop, indoor } from './indoor.js'
import { companion } from './bule.js'
import { flat, ring } from './shapes.js'

export function view(data, feedback) {
  const canvas = document.querySelector('#room')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  })
  renderer.shadowMap.enabled = true
  // Refresh only as the solar direction, character, pose or furnishings change.
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-9, 9, 8, -8, 0.01, 80)
  const room = makeRoom(scene),
    objects = new Map()
  const confetti = celebration(scene)
  const ray = new T.Raycaster(),
    camTarget = new T.Vector3(),
    seatTarget = new T.Vector3(),
    projVec = new T.Vector3(),
    rayCoord = new T.Vector2()
  const marker = ring(
    scene,
    new T.MeshBasicMaterial({ color: '#ffe486', transparent: true }),
    0.39,
    0.036,
    0,
    0.057,
    0,
    true
  )
  marker.visible = false
  let cupId,
    heldId,
    occupiedQuilt,
    tuck = 0
  const bule = companion(scene, data, {
    ...feedback,
    bedding(id, dt, breath) {
      if (!occupiedQuilt && !id) return
      const quilt = id ? objects.get(id)?.getObjectByName('quilt') : null
      // Each cloned bed has independent weights, even though they share one geometry.
      if (occupiedQuilt && quilt && occupiedQuilt !== quilt) {
        occupiedQuilt.morphTargetInfluences[0] = 0
        tuck = 0
      }
      if (quilt) occupiedQuilt = quilt
      if (!occupiedQuilt) return
      const previous = tuck
      tuck = clamp(tuck + dt * (quilt ? 1.62 : -2.45), 0, 1)
      occupiedQuilt.morphTargetInfluences[0] = T.MathUtils.smoothstep(tuck, 0, 1) * (0.975 + 0.025 * breath)
      if (previous !== tuck && (tuck === 0 || tuck === 1)) renderer.shadowMap.needsUpdate = true
      if (!tuck) occupiedQuilt = null
    },
    holdBook(id) {
      if (heldId === id) return
      const previous = objects.get(heldId),
        next = objects.get(id)
      if (previous) previous.visible = true
      if (next) next.visible = false
      heldId = id
      renderer.shadowMap.needsUpdate = true
    },
    prepare(id) {
      if (cupId && cupId !== id) {
        const original = objects.get(cupId)
        if (original) original.visible = true
        feedback.sound?.('cup')
      }
      cupId = id
      const mug = objects.get(id)
      if (mug) {
        mug.userData.hot = Date.now()
        mug.visible = false
      }
    },
    spin(id, delta) {
      const sphere = objects.get(id)?.getObjectByName('earth')
      if (sphere) sphere.userData.speed = Math.max(sphere.userData.speed || 0, delta * 32)
    },
    marker(pos) {
      marker.visible = true
      marker.position.set(pos.x, 0.057, pos.z)
    },
    arrive(auto) {
      marker.visible = false
      if (auto) feedback.saveRoutine()
      else feedback.save()
    }
  })
  const lightRig = lighting(scene, room, renderer, objects, bule, data, camera)
  let width,
    height,
    pixel,
    originX,
    originY,
    editing = false,
    highlightId = null,
    invalid = false,
    frame = 0
  const outline = new T.Box3Helper(new T.Box3(), 0xffcd65)
  outline.material.transparent = true
  outline.material.depthTest = false
  outline.material.opacity = 0.89
  outline.renderOrder = 5
  outline.visible = false
  scene.add(outline)
  const cursor = ring(scene, flat('#ffdf7f'), 0.5, 0.015, 0, 0.045, 0, true)
  cursor.visible = false
  scene.add(cursor)
  function select(id, bad = false) {
    highlightId = id
    invalid = bad
    const obj = objects.get(id)
    outline.visible = !!obj
    cursor.visible = false
    if (!obj) return
    const i = obj.userData.item,
      c = catalog[i.type]
    const col = bad ? 0xff6861 : 0xffe29a
    cursor.material.color.set(col)
    outline.material.color.set(col)
    outline.box.makeEmpty()
    obj.updateWorldMatrix(true, true)
    obj.traverse((m) => {
      if (m.isMesh && !m.userData.skip) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
        outline.box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld))
      }
    })
    outline.box.expandByScalar(0.036)
    if (!c.wall) {
      cursor.visible = true
      cursor.position.set(i.x, i.y + 0.044, i.z)
      cursor.rotation.set(-Math.PI / 2, angle(i), 0, 'YXZ')
      cursor.scale.set(c.w + 0.21, c.d + 0.21, 1)
    }
  }
  function place(i) {
    let o = objects.get(i.id)
    if (!o || o.userData.item.type !== i.type) {
      if (o) scene.remove(o)
      o = model(i.type)
      scene.add(o)
      objects.set(i.id, o)
    }
    o.position.set(i.x, i.y, i.z)
    o.rotation.y = angle(i)
    o.userData.item = i
    return o
  }
  let sky = climate(data.settings)
  function windowSky(mode) {
    return mode === 'night'
      ? { ...sky, solarHour: 1.5, weights: { night: 1, day: 0, dawn: 0, dusk: 0 } }
      : sky
  }
  function environment() {
    const next = climate(data.settings)
    if (next.minute !== sky.minute) bule.onTimeChange(next)
    sky = next
    room.setSky(windowSky(presentation?.mode))
    feedback.sky(sky)
  }
  function lights() {
    renderer.shadowMap.needsUpdate = true
    environment()
    lightRig.sync()
  }
  function sync(items = data.items) {
    for (const [id, o] of objects) {
      if (!items.some((i) => i.id === id)) {
        o.traverse((m) => {
          if (m.userData.owned) m.material.dispose()
        })
        scene.remove(o)
        objects.delete(id)
      }
    }
    items.forEach(place)
    select(highlightId, invalid)
    lights()
  }
  function resize() {
    width = innerWidth
    height = innerHeight
    renderer.setPixelRatio(data.settings.eco ? 1 : Math.min(2, window.devicePixelRatio))
    renderer.setSize(width, height, false)
    paintBackground = backdrop(scene, width, height)
    updateCamera()
  }
  function quality() {
    renderer.setPixelRatio(data.settings.eco ? 1 : Math.min(2, window.devicePixelRatio))
    lightRig.quality()
    renderer.shadowMap.needsUpdate = true
  }
  let paintBackground
  // A temporary view of the desk. The user's own composition survives pauses and reloads.
  let studyView = null
  function frameDesk(on) {
    const pair = on && bule.studyPlace
    if (pair && !studyView) {
      const seat = pair.chair
      const original = data.camera
      const yaw = pair.heading + 1.774
      const delta = yaw - original.yaw
      studyView = { original, seat, t: 0, yaw: original.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) }
      data.camera = { ...original }
    } else if (!on && studyView) {
      data.camera = studyView.original
      studyView = null
      updateCamera()
    }
  }
  function approachDesk(dt) {
    if (!studyView || studyView.t === 1) return
    const view = studyView
    view.t = Math.min(1, view.t + dt / 1.65)
    const mix = view.t * view.t * (3 - 2 * view.t)
    const end = { x: 0, y: 0, pitch: 0.48, yaw: view.yaw, zoom: width < 720 ? 2.92 : 1.86 }
    for (const k in end) data.camera[k] = view.original[k] + mix * (end[k] - view.original[k])
    updateCamera()
  }
  let presentation = null,
    cameraRevision
  function present(mode, prefs) {
    presentation = mode ? director(mode, prefs, bule, data, presentation?.pose) : null
    room.setSky(windowSky(mode))
    updateCamera()
  }
  function freeCorner(w, h) {
    const points = [
      bule.p.position,
      { x: 0.16, y: 3.18, z: -4.6 },
      ...data.items
        .filter((i) => !catalog[i.type].rug)
        .map((i) => ({ ...i, y: i.y + catalog[i.type].h * 0.62 }))
    ].map(screen)
    let best = 'tl',
      score = Infinity
    for (const key of ['tl', 'tr', 'bl']) {
      const x = key[1] === 'l' ? 0.04 * width + w / 2 : 0.96 * width - w / 2
      const y = key[0] === 't' ? 0.06 * height + h / 2 : 0.94 * height - h / 2
      let cost = 0
      points.forEach((p, i) => {
        const d = Math.hypot(
          Math.max(0, Math.abs(x - p.x) - w * 0.5),
          Math.max(0, Math.abs(y - p.y) - h * 0.5)
        )
        cost += Math.max(0, (i === 1 ? 3.1 : 1.55) * pixel - d) * (i < 2 ? 6 : 1)
      })
      if (cost < score) {
        best = key
        score = cost
      }
    }
    return best
  }
  function updateCamera() {
    cameraRevision = presentation?.revision
    const c = presentation?.pose ?? data.camera,
      mobile = width < 720
    c.pitch = clamp(c.pitch, 0.12, 1.48)
    c.zoom = clamp(c.zoom, 0.61, 2.92)
    c.x = clamp(c.x, -0.7, 0.7)
    c.y = clamp(c.y, -0.7, 0.7)
    const left = editing && !mobile ? Math.min(width * 0.29, 326) : 0
    const top = presentation
      ? height * 0.035
      : mobile
        ? Math.min(95, height * 0.14)
        : Math.min(39, height * 0.043)
    const bottom = presentation
      ? top
      : mobile
        ? editing
          ? 239
          : Math.min(156, height * 0.24)
        : Math.min(131, Math.max(92, height * 0.151))
    const availableWidth = width - left - (presentation ? width * 0.045 : mobile ? 8 : 88),
      availableHeight = height - top - bottom
    const projectedDepth = (W + 0.35) * Math.abs(Math.sin(c.yaw)) + (D + 0.35) * Math.abs(Math.cos(c.yaw))
    const extent = projectedDepth * Math.sin(c.pitch) + (H + 0.65) * Math.cos(c.pitch)
    pixel =
      Math.min(
        availableWidth / Math.hypot(W + 0.45, D + 0.45),
        Math.max(128, availableHeight) / Math.max(11.13, extent)
      ) * c.zoom
    if (presentation) {
      const close = Math.min(width / c.span, height / c.vertical)
      pixel += c.detail * (close - pixel)
    }
    originX = (width + left) * 0.5
    originY = top + availableHeight * 0.5
    const centerX = originX + width * c.x
    // On tall screens the study close-up would put the wall clock behind the
    // screen clock. Leave sky above the cornice and ease the offset in with the shot.
    const headroom =
      presentation?.mode === 'study' && width < 620 && height > width * 1.35 ? height * 0.145 * c.detail : 0
    const centerY = originY + height * c.y + headroom
    camera.left = -centerX / pixel
    camera.right = (width - centerX) / pixel
    camera.top = centerY / pixel
    camera.bottom = (centerY - height) / pixel
    const target = presentation ? camTarget.set(c.cx, c.cy, c.cz) : camTarget.set(0, 2.24, 0)
    if (!presentation && studyView) {
      const { seat, t } = studyView
      const blend = t * t * (3 - 2 * t)
      target.lerp(seatTarget.set(seat.x, 1.75, seat.z), blend)
    }
    camera.position.setFromSphericalCoords(35, Math.PI / 2 - c.pitch, c.yaw).add(target)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (room.left.visible !== Math.sin(c.yaw) > -0.075 || room.back.visible !== Math.cos(c.yaw) > -0.075)
      renderer.shadowMap.needsUpdate = true
    room.left.visible = Math.sin(c.yaw) > -0.075
    room.back.visible = Math.cos(c.yaw) > -0.075
    for (const o of objects.values()) {
      const i = o.userData.item
      if (catalog[i.type].wall) o.visible = (i.r === 2 ? room.left : room.back).visible
    }
  }
  function zoom(f, x = originX, y = originY) {
    const c = data.camera
    const next = clamp(c.zoom * f, 0.61, 2.92),
      ratio = next / c.zoom
    c.x = c.x * ratio + ((x - originX) / width) * (1 - ratio)
    c.y = c.y * ratio + ((y - originY) / height) * (1 - ratio)
    c.zoom = next
    updateCamera()
  }
  function resetCamera() {
    if (studyView) frameDesk(false)
    else Object.assign(data.camera, initialCamera)
    updateCamera()
  }
  function shoot(x, y) {
    ray.setFromCamera(rayCoord.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera)
    return ray.ray
  }
  function onPlane(x, y, axis = 'y', value = 0) {
    const n = new T.Vector3()
    n[axis] = 1
    return shoot(x, y).intersectPlane(new T.Plane(n, -value), new T.Vector3())
  }
  function pick(x, y, ignore) {
    shoot(x, y)
    const targets = Array.from(objects.values()).filter((o) => o.visible && o.userData.item.id !== ignore)
    if (!editing) {
      targets.push(bule.p)
      if (room.back.visible) targets.push(room.glass)
    }
    const hits = ray.intersectObjects(targets, true)
    for (const hit of hits) {
      let obj = hit.object
      if (obj === room.glass) return { type: 'window' }
      if (obj.userData.skip || !obj.isMesh) continue
      while (obj.visible && obj.parent && obj.parent !== scene) obj = obj.parent
      if (!obj.visible) continue
      if (obj === bule.p) return { type: 'bule' }
      const i = obj.userData.item
      if (i && i.id !== ignore) return i
    }
  }
  function screen(v) {
    const p = projVec.set(v.x, v.y, v.z).project(camera)
    return { x: ((p.x + 1) * width) / 2, y: ((1 - p.y) * height) / 2 }
  }
  function photo() {
    renderer.render(scene, camera)
    canvas.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'BULE-' + Date.now() + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    })
  }
  const events = {
    thunder() {
      feedback.sound?.('thunder')
      if (Math.random() < 0.35) bule.startle()
    },
    show() {
      if (
        !['study', 'night'].includes(presentation?.mode) &&
        data.settings.auto &&
        data.settings.motion &&
        !editing &&
        !data.timer &&
        ['idle', 'walk', 'rest', 'read'].includes(bule.state) &&
        Math.random() < 0.57
      )
        bule.act('watch')
    }
  }
  let time = 0,
    prev = performance.now(),
    lastInput = prev - 1200,
    due = 0,
    rate = 0,
    animation = null,
    wake,
    faded = false
  function queue() {
    if (!document.hidden && !faded && animation === null) animation = requestAnimationFrame(draw)
  }
  function activity() {
    lastInput = performance.now()
    clearTimeout(wake)
    queue()
  }
  function visibility() {
    clearTimeout(wake)
    cancelAnimationFrame(animation)
    animation = null
    prev = performance.now()
    due = 0
    if (!document.hidden && !faded) activity()
  }
  function setFaded(value) {
    if (faded === value) return
    faded = value
    visibility()
  }
  function draw(now) {
    animation = null
    if (document.hidden || faded) return
    const fps = frameRate(
      bule,
      editing,
      presentation?.mode,
      now - lastInput,
      data.settings.eco,
      studyView && studyView.t < 1
    )
    if (fps !== rate) {
      rate = fps
      due = now
    }
    // Carry the remainder across vsyncs (including 24 fps on 60/120 Hz displays).
    if (now + 0.8 < due) return queue()
    const interval = 1000 / fps
    due += interval
    if (due <= now + 0.8) due = now + interval
    const dt = Math.max(0, Math.min(0.25, (now - prev) / 1000))
    prev = now
    time += dt
    frame++
    if (!presentation) approachDesk(dt)
    else {
      presentation.tick(dt)
      if (presentation.revision !== cameraRevision) updateCamera()
    }
    bule.tick(dt, time, presentation?.pose ?? data.camera)
    if (studyView && !data.timer && bule.state !== 'celebrate') frameDesk(false)
    confetti(bule.state === 'celebrate', dt, camera, bule.p.position, pixel)
    room.update(dt, time, data.settings, events)
    paintBackground(room.weights)
    indoor(objects, sky, data.settings, dt, time)
    const solarSky =
      data.settings.fixedMinute < 0
        ? { ...sky, solarHour: Math.min(24, sky.solarHour + (Date.now() % 60000) / 3600000) }
        : sky
    lightRig.update(dt, time, solarSky, presentation?.mode === 'night')
    if (!bule.path.length) marker.visible = false
    if (presentation) marker.visible = false
    if (marker.visible) {
      marker.scale.setScalar(0.85 + 0.17 * Math.sin(time * 6))
      marker.material.opacity = 0.74 + 0.24 * Math.sin(time * 6)
    }
    feedback.frame(bule.p.position, pixel)
    renderer.render(scene, camera)
    // Skip intermediate callbacks on long holds, but input cancels the wait immediately.
    const gap = due - performance.now()
    if (gap > 38) wake = setTimeout(queue, gap - 21)
    else queue()
  }
  function edit(value) {
    editing = value
    marker.visible = false
    bule.setEdit(value)
    select(null)
    updateCamera()
  }
  sync()
  resize()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', visibility)
  queue()
  return {
    activity,
    setFaded,
    bule,
    present,
    freeCorner,
    get director() {
      return presentation
    },
    frameDesk,
    get minute() {
      return sky.minute
    },
    get weather() {
      return sky.weather
    },
    get savedCamera() {
      return studyView?.original || data.camera
    },
    objects,
    room,
    renderer,
    sync,
    lights,
    quality,
    environment,
    select,
    pick,
    onPlane,
    screen,
    updateCamera,
    resetCamera,
    zoom,
    edit,
    photo,
    get editing() {
      return editing
    },
    get frame() {
      return frame
    }
  }
}
