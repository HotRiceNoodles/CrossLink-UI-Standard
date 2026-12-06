import { reactive } from 'vue'
import i18n from '@/locale'
import type { ProviderCircuits, ProviderCircuit } from '@/types'

export type ScreenEventType =
  | 'circuitOpen'
  | 'circuitHalfOpen'
  | 'circuitClosed'
  | 'anomaly'
  | 'notice'

export interface ScreenEvent {
  id: number
  type: ScreenEventType
  /** 主体(供应商 / 模型) */
  subject: string
  /** 补充说明(错误类型等) */
  detail: string
  at: number
}

const MAX_EVENTS = 40

/**
 * 大屏事件总线 —— 由熔断快照的轮询 diff 派生运行事件。
 * 现阶段后端没有独立的事件流接口,快照 diff 是零成本的真数据来源;
 * 后续若增加事件 API,在此处并联接入即可,组件无感。
 */
export function useScreenEvents() {
  const events = reactive<ScreenEvent[]>([])
  let seq = 1
  let prev: Map<string, ProviderCircuit> | null = null

  function circuitKey(c: ProviderCircuit): string {
    return c.provider + '/' + (c.model || '*')
  }

  function push(type: ScreenEventType, subject: string, detail: string) {
    events.unshift({ id: seq++, type, subject, detail, at: Date.now() })
    if (events.length > MAX_EVENTS) events.splice(MAX_EVENTS)
  }

  /** 每轮 circuits 快照后调用,与上轮 diff 出状态迁移事件 */
  function ingestCircuits(snapshot: ProviderCircuits | undefined) {
    if (!snapshot) return
    const next = new Map<string, ProviderCircuit>()
    snapshot.circuits.forEach((c) => next.set(circuitKey(c), c))

    if (prev) {
      // 新出现的电路 → 熔断
      next.forEach((c, key) => {
        const old = prev!.get(key)
        if (!old) {
          push(
            'circuitOpen',
            c.provider,
            c.model ? `${c.model} · ${c.error_type || 'upstream'}` : c.error_type || 'upstream',
          )
        } else if (old.state === 'open' && c.state === 'half_open') {
          const probing = i18n.global.t('screen.events.probing')
          push('circuitHalfOpen', c.provider, c.model ? `${c.model} · ${probing}` : probing)
        }
      })
      // 消失的电路 → 恢复闭合
      prev.forEach((c, key) => {
        if (!next.has(key)) {
          const recovered = i18n.global.t('screen.events.recovered')
          push('circuitClosed', c.provider, c.model ? `${c.model} · ${recovered}` : recovered)
        }
      })
    }
    prev = next
  }

  function pushNotice(detail: string) {
    push('notice', 'system', detail)
  }

  return { events, ingestCircuits, pushNotice }
}
