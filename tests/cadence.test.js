import assert from 'node:assert/strict'
import test from 'node:test'
import { frameRate } from '../src/cadence.js'

test('自适应帧率优先响应输入、移动与庆祝，保持节能上限', () => {
  const idle = { state: 'idle', path: [] }
  assert.equal(frameRate(idle, false, '', 3000), 30)
  assert.equal(frameRate(idle, false, '', 60000), 20)
  assert.equal(frameRate(idle, true, '', 61000), 60)
  assert.equal(frameRate(idle, false, '', 61000, false, true), 60)
  assert.equal(frameRate({ ...idle, path: [{}] }, false, '', 62000), 60)
  assert.equal(frameRate({ ...idle, state: 'celebrate' }, false, '', 62000), 60)
  for (const state of ['study', 'read', 'focus']) {
    assert.equal(frameRate({ ...idle, state }, false, '', 5000), 24)
  }
  const asleep = { ...idle, state: 'sleep' }
  assert.equal(frameRate(asleep, false, 'night', 62000), 15)
  assert.equal(frameRate(asleep, false, 'night', 62000, true), 12)
  assert.equal(frameRate(asleep, false, 'night', 0), 60)
  assert.equal(frameRate(idle, true, '', 0, true), 30)
})
