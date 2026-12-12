import * as T from 'three'
import { model } from './models.js'
import {
  catalog,
  defaults,
  valid,
  moveWithChildren,
  children,
  solids,
  navigate,
  free,
  clamp,
  W,
  D,
  H,
  local
} from './layout.js'
import { library, editbar, $ } from './ui.js'
const holiday = (i) => catalog[i.type].category === '圣诞'
const thumbs = {}
let thumbRenderer
function disposeThumbs() {
  if (!thumbRenderer) return
  thumbRenderer.dispose()
  thumbRenderer = null
}
function thumbnail(type) {
  if (thumbs[type]) return thumbs[type]
  if (!thumbRenderer) {
    thumbRenderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    thumbRenderer.setSize(240, 200)
  }
  const c = catalog[type],
    size = Math.max(c.w * 0.99 + c.d * 0.38, c.h + 0.36 * c.d) * 0.57
  const cam = new T.OrthographicCamera(-size * 1.2, size * 1.2, size, -size, 0.01, 50)
  const scene = new T.Scene(),
    o = model(type)
  o.traverse((m) => {
    if (m.isLight || m.isSprite || m.userData.skip) m.visible = false
  })
  const sun = new T.DirectionalLight(0xffe8cc, 2.3)
  sun.position.set(-4, 6, 5)
  scene.add(o, new T.HemisphereLight(0xfffdff, 0xe9d9ff, 1.93), sun)
  const target = new T.Vector3(0, c.wall ? 0 : c.h * 0.5, 0)
  cam.position.set(c.wall ? 1 : 4, c.wall ? 1 : c.rug || c.prop ? 7 : 4.3, 10).add(target)
  cam.lookAt(target)
  thumbRenderer.render(scene, cam)
  thumbs[type] = thumbRenderer.domElement.toDataURL()
  o.traverse((m) => {
    if (m.userData.owned) m.material.dispose()
  })
  if (Object.keys(thumbs).length >= Object.keys(catalog).length) disposeThumbs()
  return thumbs[type]
}
function findSpot(item, items) {
  if (valid(item, items)) return item
  const c = catalog[item.type]
  if (c.wall) {
    for (const r of [item.r, item.r === 2 ? 0 : 2]) {
      const length = r === 2 ? D : W
      for (let y = H - c.h / 2 - 0.3; y > 1.69; y -= 0.23)
        for (let u = (-length + c.w) / 2 + 0.13; u < (length - c.w) / 2; u += 0.18) {
          const cand = { ...item, y, r, x: r === 2 ? -W / 2 + 0.01 : u, z: r === 2 ? u : -D / 2 + 0.01 }
          if (valid(cand, items)) return cand
        }
    }
  } else {
    for (let d = 0; d < 6.5; d += 0.19)
      for (let a = 0; a < 6.28; a += 0.24 / Math.max(d, 0.2)) {
        const cand = { ...item, x: Math.cos(a) * d, y: 0, z: Math.sin(a) * d }
        if (valid(cand, items)) return cand
      }
  }
}
export function toggleHoliday(data) {
  if (data.items.some(holiday)) {
    data.stowed = [...(data.stowed || []), ...data.items.filter(holiday)]
    data.items = data.items.filter((i) => !holiday(i))
  } else {
    const waiting = []
    for (const i of data.stowed?.length ? data.stowed : defaults().items.filter(holiday)) {
      const next = findSpot(i, data.items)
      if (next) data.items.push(next)
      else waiting.push(i)
    }
    data.stowed = waiting
    return waiting.length
  }
  return 0
}
export function editor(data, v, save, notify) {
  let active,
    adding = false,
    category = '家具',
    preview = null
  const past = [],
    future = []
  const selected = () => active && (preview || data.items).find((i) => i.id === active)
  function refresh() {
    const i = selected()
    editbar(i, adding, past.length, future.length)
    v.select(i?.id)
    document
      .querySelectorAll('.tile')
      .forEach((o) => o.classList.toggle('current', o.dataset.key === i?.type))
  }
  function showTab(name) {
    category = name
    library(name, thumbnail)
    if (name === '摆件') {
      const control = document.createElement('label')
      control.className = 'curtains'
      control.innerHTML =
        '<span>湖蓝窗帘</span><select aria-label="湖蓝窗帘"><option value="0">移除</option><option value="0.64">窄幅</option><option value="1">标准</option><option value="1.3">宽幅</option></select>'
      const select = control.querySelector('select')
      select.value = data.settings.curtain
      select.onchange = () => {
        data.settings.curtain = Number(select.value)
        save()
      }
      $('.grid').prepend(control)
    }
    refresh()
  }
  function finish() {
    active = null
    adding = false
    preview = null
    v.sync()
    v.updateCamera()
    refresh()
  }
  function mode(on, tab = category) {
    finish()
    document.body.classList.toggle('editing', on)
    $('aside').hidden = $('#editor').hidden = !on
    v.edit(on)
    if (on) showTab(tab)
    else {
      disposeThumbs()
      past.length = future.length = 0
      save()
    }
  }
  function record(next) {
    past.push(data.items)
    future.length = 0
    if (past.length > 60) past.shift()
    data.items = next
    adding = false
    preview = null
    v.sync()
    v.updateCamera()
    v.bule.reconcile()
    save()
    refresh()
  }
  function undo(reverse) {
    const from = reverse ? future : past,
      to = reverse ? past : future
    if (!from.length) return
    to.push(data.items)
    data.items = from.pop()
    finish()
    v.bule.reconcile()
    save()
  }
  function add(type) {
    finish()
    const c = catalog[type]
    const i = {
      id: crypto.randomUUID(),
      type,
      x: 0,
      z: c.wall ? -D / 2 + 0.01 : 1.15,
      r: 0,
      y: c.wall ? 3 : 0
    }
    const next = findSpot(i, data.items)
    if (!next && !c.prop) return notify('没有合适的位置，请先挪开一些物品')
    active = i.id
    adding = true
    preview = [...data.items, next || i]
    if (c.wall && (Math.sin(data.camera.yaw) < 0 || Math.cos(data.camera.yaw) < 0)) v.resetCamera()
    v.sync(preview)
    refresh()
    v.select(active, !next)
  }
  function check(next) {
    const i = next.find((o) => o.id === active)
    return valid(i, next) && children(i, next).every((child) => valid(child, next))
  }
  function display(next) {
    preview = next
    v.sync(next)
    v.select(active, !check(next))
    v.updateCamera()
  }
  function commit(keep = false) {
    if (!preview) return finish()
    if (!check(preview)) {
      notify('这里放不下，换个位置试试')
      if (!adding) {
        preview = null
        v.sync()
        refresh()
      }
      return
    }
    const obs = solids(preview)
    if (!free(data.position, obs) && !navigate(data.position, data.position, obs).length) {
      notify('请给 BULE 留一点活动空间')
      return finish()
    }
    if (!keep) active = null
    record(preview)
  }
  function rotate() {
    const i = selected()
    if (!i) return
    const c = catalog[i.type]
    let changed
    if (c.wall) {
      changed = findSpot(
        {
          ...i,
          r: i.r === 2 ? 0 : 2,
          x: i.r === 2 ? 3.8 : -W / 2 + 0.01,
          z: i.r === 2 ? -D / 2 + 0.01 : 0
        },
        data.items
      )
      if (!changed || changed.r === i.r) return notify('另一面墙没有足够空间')
    } else changed = { ...i, r: (i.r + 1) % 8 }
    const next = adding ? [...data.items, changed] : moveWithChildren(data.items, i, changed)
    if (adding) display(next)
    else if (check(next)) record(next)
    else notify('旋转后会重叠，请先挪开一点')
  }
  function remove() {
    const i = selected()
    if (!i) return
    if (adding) return finish()
    const attached = children(i, data.items)
    active = null
    record(data.items.filter((o) => o !== i && !attached.includes(o)))
    if (attached.length) notify('已连同台面物品收起，可撤销')
  }
  function choose(obj) {
    active = obj?.id || null
    adding = false
    preview = null
    refresh()
  }
  function position(i, x, y) {
    const c = catalog[i.type]
    const next = { ...i }
    if (c.wall) {
      const a = v.onPlane(x, y, 'x', -W / 2),
        b = v.onPlane(x, y, 'z', -D / 2)
      const side = a && v.room.left.visible && Math.abs(a.z) <= D / 2 + 0.01
      if (side || (b && v.room.back.visible)) {
        next.r = side ? 2 : 0
        const p = side ? a : b
        next.y = clamp(p.y, c.h / 2 + 0.06, H - c.h / 2 - 0.06)
        next.x = side ? -W / 2 + 0.01 : clamp(p.x, (-W + c.w) / 2, (W - c.w) / 2)
        next.z = side ? clamp(p.z, (-D + c.w) / 2, (D - c.w) / 2) : -D / 2 + 0.01
      }
    } else {
      let planeY = 0
      if (c.prop)
        for (const top of data.items) {
          const s = catalog[top.type]
          if (!s.surface || s.surface <= planeY) continue
          const cursor = v.onPlane(x, y, 'y', s.surface)
          if (!cursor) continue
          const rel = local(cursor, top)
          if (Math.abs(rel.x) <= s.w / 2 && Math.abs(rel.z) <= s.d / 2) planeY = s.surface
        }
      const p = v.onPlane(x, y, 'y', planeY)
      if (p) Object.assign(next, { x: p.x, z: p.z, y: planeY })
    }
    return next
  }
  function move(x, y, offset = { x: 0, y: 0 }) {
    // Always transform the committed family. A preview may cross another table.
    const i = adding ? selected() : data.items.find((o) => o.id === active)
    if (!i) return
    const next = position(i, x - offset.x, y - offset.y)
    display(adding ? [...data.items, next] : moveWithChildren(data.items, i, next))
  }
  function dragOffset(i, x, y) {
    const pos = v.screen(i)
    return { x: x - pos.x, y: y - pos.y }
  }
  function cancelDrag() {
    if (!adding && preview) {
      preview = null
      v.sync()
      refresh()
    }
  }
  return {
    mode,
    showTab,
    finish,
    choose,
    undo,
    remove,
    rotate,
    add,
    commit,
    move,
    dragOffset,
    cancelDrag,
    get selected() {
      return selected()
    },
    get adding() {
      return adding
    }
  }
}
