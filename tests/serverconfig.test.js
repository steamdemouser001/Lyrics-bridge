import assert from 'node:assert/strict'
import test from 'node:test'

import { handleConfigSnapshot, onConfigChange } from '../src/serverconfig.js'
import { createState } from '../src/state.js'
import { normalizeHoverToHideDelay } from '../src/utils.js'

test('normalizeHoverToHideDelay 保留一位小数并裁剪到允许范围', () => {
  assert.equal(normalizeHoverToHideDelay(0.5), 0.5)
  assert.equal(normalizeHoverToHideDelay(0.55), 0.6)
  assert.equal(normalizeHoverToHideDelay(2.34), 2.3)
  assert.equal(normalizeHoverToHideDelay('1.26'), 1.3)
  assert.equal(normalizeHoverToHideDelay(0.1), 0.2)
  assert.equal(normalizeHoverToHideDelay(9), 3)
})

test('normalizeHoverToHideDelay 非法值返回 null', () => {
  assert.equal(normalizeHoverToHideDelay(''), null)
  assert.equal(normalizeHoverToHideDelay('   '), null)
  assert.equal(normalizeHoverToHideDelay('abc'), null)
  assert.equal(normalizeHoverToHideDelay(null), null)
  assert.equal(normalizeHoverToHideDelay(undefined), null)
  assert.equal(normalizeHoverToHideDelay(NaN), null)
  assert.equal(normalizeHoverToHideDelay(Infinity), null)
  assert.equal(normalizeHoverToHideDelay(true), null)
})

test('handleConfigSnapshot 读取 hover_to_hide_delay 并通知监听者', () => {
  const state = createState()
  const received = []
  const off = onConfigChange(state, (config, delay) => received.push([config.hover_to_hide_delay, delay]))

  handleConfigSnapshot(state, { hover_to_hide_delay: 0.8, show_lyrics: true })

  assert.equal(state.serverConfig.show_lyrics, true)
  assert.equal(state.hoverToHideDelay, 0.8)
  assert.deepEqual(received, [[0.8, 0.8]])

  off()
  handleConfigSnapshot(state, { hover_to_hide_delay: 1.2 })
  assert.equal(state.hoverToHideDelay, 1.2)
  assert.equal(received.length, 1)
})

test('handleConfigSnapshot 忽略非法载荷并将非法字段回退为 null', () => {
  const state = createState()
  handleConfigSnapshot(state, null)
  assert.equal(state.serverConfig, null)
  handleConfigSnapshot(state, [])
  assert.equal(state.serverConfig, null)

  handleConfigSnapshot(state, { hover_to_hide_delay: 'abc' })
  assert.equal(state.hoverToHideDelay, null)
})
