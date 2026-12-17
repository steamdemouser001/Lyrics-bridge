import {
  DEFAULT_HOVER_TO_HIDE_ENTER_DELAY,
  DEFAULT_SERVER_URL,
  HOVER_TO_HIDE_ENTER_DELAY_PATH,
  HOVER_TO_HIDE_ENTER_DELAY_STEP,
  MAX_HOVER_TO_HIDE_ENTER_DELAY,
  MIN_HOVER_TO_HIDE_ENTER_DELAY,
} from './constants.js'
import { getConfig } from './config.js'
import { onConfigChange } from './serverconfig.js'
import { logDebug, normalizeHoverToHideEnterDelay, normalizeServerUrl } from './utils.js'
import { connect, disconnect, isWsOpen, sendConfigUpdate, sendPluginCommand } from './websocket.js'

export function defineSettings(ctx, state) {
  const SettingsPanel = {
    name: 'WinIslandBridgeSettings',
    setup() {
      const { h, ref, onMounted } = ctx.vue
      const serverUrl = ref(DEFAULT_SERVER_URL)
      const autoReconnect = ref(true)
      const autoLaunch = ref(true)
      const saving = ref(false)
      const hoverToHideEnterDelay = ref(DEFAULT_HOVER_TO_HIDE_ENTER_DELAY)
      const stopConfigListener = onConfigChange(state, (_config, delay) => {
        if (delay != null) hoverToHideEnterDelay.value = delay
      })
      if (typeof ctx.vue.onUnmounted === 'function') ctx.vue.onUnmounted(stopConfigListener)

      const reload = async () => {
        try {
          const config = await getConfig(ctx)
          serverUrl.value = config.serverUrl
          autoReconnect.value = config.autoReconnect
          const savedAutoLaunch = await ctx.storage.get('autoLaunch')
          autoLaunch.value = savedAutoLaunch !== false
          if (state.hoverToHideEnterDelay != null) hoverToHideEnterDelay.value = state.hoverToHideEnterDelay
        } catch (error) {
          logDebug('读取设置失败', error)
        }
      }

      const saveAndReconnect = async () => {
        if (saving.value) return
        // 保存前规范化并校验地址，非法地址会导致连接每 5 秒静默失败一次
        const rawInput = serverUrl.value.trim()
        const normalizedUrl = normalizeServerUrl(rawInput)
        if (rawInput && !normalizedUrl) {
          ctx.toast.warning('服务端地址无效，需为 ws:// 或 wss:// 开头的地址')
          return
        }
        const nextServerUrl = normalizedUrl || DEFAULT_SERVER_URL
        saving.value = true
        try {
          serverUrl.value = nextServerUrl
          await ctx.storage.set('serverUrl', nextServerUrl)
          await ctx.storage.set('autoReconnect', Boolean(autoReconnect.value))
          await ctx.storage.set('autoLaunch', Boolean(autoLaunch.value))
          disconnect(state)
          await connect(state, ctx)
          ctx.toast.success('EchoMusic-Lyrics-WinIsland 设置已保存')
        } catch (error) {
          logDebug('设置保存失败', error)
          ctx.toast.warning('EchoMusic-Lyrics-WinIsland 设置保存失败')
        } finally {
          saving.value = false
        }
      }

      const applyHoverToHideEnterDelay = () => {
        const normalized = normalizeHoverToHideEnterDelay(hoverToHideEnterDelay.value)
        if (normalized == null) {
          ctx.toast.warning(`隐藏前等待时间无效，需为 ${MIN_HOVER_TO_HIDE_ENTER_DELAY} ~ ${MAX_HOVER_TO_HIDE_ENTER_DELAY} 秒之间的数字`)
          return
        }
        hoverToHideEnterDelay.value = normalized
        if (!isWsOpen(state)) {
          ctx.toast.warning('未连接灵动岛，无法修改隐藏前等待时间')
          return
        }
        if (!sendConfigUpdate(state, HOVER_TO_HIDE_ENTER_DELAY_PATH, normalized)) {
          ctx.toast.warning('隐藏前等待时间修改失败')
          return
        }
        // 服务端应用后会广播 config_snapshot 校正实际生效值
        state.hoverToHideEnterDelay = normalized
        ctx.toast.success('隐藏前等待时间已更新')
      }

      const openIslandSettings = () => {
        if (!isWsOpen(state)) {
          ctx.toast.warning('未连接灵动岛，无法打开设置')
          return
        }
        if (sendPluginCommand(state, 'open_settings')) {
          ctx.toast.success('已打开灵动岛设置')
        } else {
          ctx.toast.warning('未连接灵动岛，无法打开设置')
        }
      }

      onMounted(() => {
        if (state.hoverToHideEnterDelay != null) hoverToHideEnterDelay.value = state.hoverToHideEnterDelay
        void reload()
        // 打开面板时主动拉取一次当前配置，避免服务端配置变更后显示过期值
        if (isWsOpen(state)) sendPluginCommand(state, 'get_config')
      })

      const rowStyle = {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        padding: '14px 0',
        borderBottom: '1px solid var(--color-border, rgba(128, 128, 128, 0.18))',
      }
      const labelStyle = {
        fontSize: '14px',
        fontWeight: '700',
        color: 'var(--color-text-main, inherit)',
      }
      const descriptionStyle = {
        marginTop: '4px',
        fontSize: '12px',
        color: 'var(--color-text-secondary, rgba(128, 128, 128, 0.8))',
      }
      const inputStyle = {
        width: '280px',
        maxWidth: '100%',
        height: '36px',
        padding: '0 12px',
        borderRadius: '10px',
        border: '1px solid var(--control-border, rgba(128, 128, 128, 0.28))',
        background: 'var(--control-muted-bg, rgba(128, 128, 128, 0.12))',
        color: 'var(--color-text-main, inherit)',
        outline: 'none',
      }

      const secondaryButtonStyle = {
        height: '36px',
        padding: '0 16px',
        borderRadius: '10px',
        fontWeight: '700',
        border: '1px solid var(--control-border, rgba(128, 128, 128, 0.28))',
        background: 'var(--control-muted-bg, rgba(128, 128, 128, 0.12))',
        color: 'var(--color-text-main, inherit)',
        cursor: 'pointer',
      }

      return () => h('div', { style: { display: 'grid', gap: '4px' } }, [
        h('div', { style: rowStyle }, [
          h('div', null, [
            h('div', { style: labelStyle }, '服务端地址'),
            h('div', { style: descriptionStyle }, 'EchoMusic-Lyrics-WinIsland WebSocket 服务地址'),
          ]),
          h('input', {
            value: serverUrl.value,
            placeholder: DEFAULT_SERVER_URL,
            disabled: saving.value,
            style: inputStyle,
            onInput: (event) => {
              serverUrl.value = event.target.value
            },
            onKeydown: (event) => {
              if (event.key === 'Enter') saveAndReconnect()
            },
          }),
        ]),
        h('div', { style: rowStyle }, [
          h('div', null, [
            h('div', { style: labelStyle }, '自动重连'),
            h('div', { style: descriptionStyle }, '断开后自动重新连接'),
          ]),
          h('input', {
            type: 'checkbox',
            checked: autoReconnect.value,
            disabled: saving.value,
            style: { width: '20px', height: '20px', accentColor: 'var(--color-primary, #1a73e8)' },
            onChange: (event) => {
              autoReconnect.value = event.target.checked
            },
          }),
        ]),
        h('div', { style: rowStyle }, [
          h('div', null, [
            h('div', { style: labelStyle }, '自动启动辅助进程'),
            h('div', { style: descriptionStyle }, 'EchoMusic 启动时自动运行 bridge 服务端'),
          ]),
          h('input', {
            type: 'checkbox',
            checked: autoLaunch.value,
            disabled: saving.value,
            style: { width: '20px', height: '20px', accentColor: 'var(--color-primary, #1a73e8)' },
            onChange: (event) => {
              autoLaunch.value = event.target.checked
            },
          }),
        ]),
        h('div', { style: rowStyle }, [
          h('div', null, [
            h('div', { style: labelStyle }, '隐藏前等待时间(s)'),
            h('div', { style: descriptionStyle }, `鼠标靠近灵动岛一定范围后，等待该时间才隐藏（${MIN_HOVER_TO_HIDE_ENTER_DELAY} ~ ${MAX_HOVER_TO_HIDE_ENTER_DELAY} 秒，0 为立即隐藏）`),
          ]),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
            h('input', {
              type: 'number',
              min: MIN_HOVER_TO_HIDE_ENTER_DELAY,
              max: MAX_HOVER_TO_HIDE_ENTER_DELAY,
              step: HOVER_TO_HIDE_ENTER_DELAY_STEP,
              value: hoverToHideEnterDelay.value,
              disabled: saving.value,
              style: { ...inputStyle, width: '110px', textAlign: 'center' },
              onInput: (event) => {
                hoverToHideEnterDelay.value = event.target.value
              },
              onKeydown: (event) => {
                if (event.key === 'Enter') applyHoverToHideEnterDelay()
              },
            }),
            h('button', {
              type: 'button',
              style: secondaryButtonStyle,
              onClick: applyHoverToHideEnterDelay,
            }, '应用'),
          ]),
        ]),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '14px' } }, [
          h('button', {
            type: 'button',
            style: secondaryButtonStyle,
            onClick: openIslandSettings,
          }, '打开设置'),
          h('button', {
            type: 'button',
            disabled: saving.value,
            style: {
              height: '36px',
              padding: '0 16px',
              border: 0,
              borderRadius: '10px',
              background: 'var(--color-primary, #1a73e8)',
              color: '#fff',
              fontWeight: '700',
              cursor: saving.value ? 'not-allowed' : 'pointer',
              opacity: saving.value ? 0.65 : 1,
            },
            onClick: saveAndReconnect,
          }, saving.value ? '保存中...' : '保存并重连'),
        ]),
      ])
    },
  }

  ctx.ui.settings.define({
    id: 'Lyrics-bridge',
    title: '灵动岛歌词',
    description: '将 EchoMusic 的歌词和播放状态推送到外部歌词软件，并支持接收外部歌词软件的播放控制指令',
    component: SettingsPanel,
  })
}
