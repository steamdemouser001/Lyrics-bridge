import { HOVER_TO_HIDE_DELAY_PATH } from './constants.js'
import { normalizeHoverToHideDelay } from './utils.js'

// 订阅服务端配置快照变更，返回取消订阅函数
export function onConfigChange(state, listener) {
  if (typeof listener !== 'function') return () => {}
  if (!(state.configListeners instanceof Set)) state.configListeners = new Set()
  state.configListeners.add(listener)
  return () => {
    state.configListeners.delete(listener)
  }
}

// 处理服务端下发的全量配置快照，并通知设置面板刷新显示
export function handleConfigSnapshot(state, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return
  state.serverConfig = payload
  state.hoverToHideDelay = normalizeHoverToHideDelay(payload[HOVER_TO_HIDE_DELAY_PATH])
  for (const listener of state.configListeners) {
    try {
      listener(state.serverConfig, state.hoverToHideDelay)
    } catch { }
  }
}
