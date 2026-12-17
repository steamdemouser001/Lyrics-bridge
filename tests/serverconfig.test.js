import assert from 'node:assert/strict'
import test from 'node:test'

import { handleConfigSnapshot, onConfigChange } from '../src/serverconfig.js'
import { createState } from '../src/state.js'
import { normalizeHoverToHideEnterDelay } from '../src/utils.js'

test('normalizeHoverToHideEnterDelay 保留一位小数并裁剪到允许范围', () => {
  assert.equal(normalizeHoverToHideEnterDelay(0), 0)
  assert.equal(normalizeHoverToHideEnterDelay('0'), 0)
  assert.equal(normalizeHoverToHideEnterDelay(0.5), 0.5)
  assert.equal(normalizeHoverToHideEnterDelay(0.55), 0.6)
  assert.equal(normalizeHoverToHideEnterDelay(2.34), 2.3)
  assert.equal(normalizeHoverToHideEnterDelay('1.26'), 1.3)
  assert.equal(normalizeHoverToHideEnterDelay(-1), 0)
  assert.equal(normalizeHoverToHideEnterDelay(9), 3)
})

test('normalizeHoverToHideEnterDelay 非法值返回 null', () => {
  assert.equal(normalizeHoverToHideEnterDelay(''), null)
  assert.equal(normalizeHoverToHideEnterDelay('   '), null)
  assert.equal(normalizeHoverToHideEnterDelay('abc'), null)
  assert.equal(normalizeHoverToHideEnterDelay(null), null)
  assert.equal(normalizeHoverToHideEnterDelay(undefined), null)
  assert.equal(normalizeHoverToHideEnterDelay(NaN), null)
  assert.equal(normalizeHoverToHideEnterDelay(Infinity), null)
  assert.equal(normalizeHoverToHideEnterDelay(true), null)
})

test('handleConfigSnapshot 读取 hover_to_hide_enter_delay 并通知监听者', () => {
  const state = createState()
  const received = []
  const off = onConfigChange(state, (config, delay) => received.push([config.hover_to_hide_enter_delay, delay]))

  handleConfigSnapshot(state, { hover_to_hide_enter_delay: 0.8, show_lyrics: true })

  assert.equal(state.serverConfig.show_lyrics, true)
  assert.equal(state.hoverToHideEnterDelay, 0.8)
  assert.deepEqual(received, [[0.8, 0.8]])

  off()
  handleConfigSnapshot(state, { hover_to_hide_enter_delay: 0 })
  assert.equal(state.hoverToHideEnterDelay, 0)
  assert.equal(received.length, 1)
})

test('handleConfigSnapshot 忽略非法载荷并将非法字段回退为 null', () => {
  const state = createState()
  handleConfigSnapshot(state, null)
  assert.equal(state.serverConfig, null)
  handleConfigSnapshot(state, [])
  assert.equal(state.serverConfig, null)

  handleConfigSnapshot(state, { hover_to_hide_enter_delay: 'abc' })
  assert.equal(state.hoverToHideEnterDelay, null)
})
