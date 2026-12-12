import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaults,
  valid,
  free,
  solids,
  navigate,
  dist,
  clear,
  children,
  moveWithChildren,
  restore,
  support
} from '../src/layout.js'
const { items, position } = defaults()
const obs = solids(items)
test('初始物品均在房间内且无碰撞，BULE 起点可达', () => {
  assert.deepEqual(
    items.filter((i) => !valid(i, items)),
    []
  )
  assert.ok(free(position, obs))
  assert.ok(!free({ x: -5, z: 0 }, obs))
  assert.ok(!free(items[2], obs))
})
test('直达、绕行、点到障碍物和完全封闭的房间', () => {
  const start = { x: -2, z: 0 },
    end = { x: 2, z: 0 }
  assert.deepEqual(navigate(start, end, []), [end])
  const block = [{ type: 'chair', x: 0, z: 0, r: 1 }]
  const path = navigate(start, end, block)
  assert.ok(path.length > 1)
  assert.deepEqual(path.at(-1), end)
  let last = start
  for (const next of path) {
    assert.ok(clear(last, next, block))
    last = next
  }
  const near = navigate(start, block[0], block).at(-1)
  assert.ok(free(near, block) && dist(near, block[0]) < 2)
  const blocked = []
  for (let x = -4; x <= 4; x += 2)
    for (let z = -3; z <= 3; z += 2) blocked.push({ type: 'tree', x, z, r: 0 })
  assert.deepEqual(navigate(start, end, blocked), [])
})
test('对默认房间采样，检查路线每个区段', () => {
  for (let x = -4; x < 5; x++)
    for (let z = -3; z <= 3; z++) {
      let prev = position
      for (const p of navigate(position, { x, z }, obs)) {
        assert.ok(clear(prev, p, obs))
        prev = p
      }
      assert.ok(free(prev, obs))
    }
})
test('旋转桌子连同台面物品一起移动，能拒绝重叠、越界与挡窗', () => {
  const desk = items[2],
    family = children(desk, items)
  assert.equal(family.length, 4)
  const moved = { ...desk, x: 0.5, z: 1, r: 4 }
  const group = moveWithChildren([desk, ...family], desk, moved)
  assert.ok(group.every((i) => valid(i, group)))
  assert.ok(group.slice(1).every((i) => support(i, group).id === desk.id))
  assert.ok(!valid({ ...desk, z: 2 }, items))
  assert.ok(!valid({ ...desk, x: 8 }, items))
  assert.ok(!valid({ ...items.find((i) => i.type === 'wreath'), x: 0 }, items))
})
test('序列化后保留物品、设置、镜头、圣诞收纳及位置，损坏时回退', () => {
  const saved = defaults()
  saved.settings.lights = false
  saved.camera.zoom = 1.3
  saved.stowed = saved.items.splice(saved.items.findIndex((i) => i.type === 'tree'))
  assert.deepEqual(restore(JSON.stringify(saved)), saved)
  for (const s of ['{', 'null', '{"items":[{}]}']) assert.deepEqual(restore(s), defaults())
})
