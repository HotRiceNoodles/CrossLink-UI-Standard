import { describe, it, expect } from 'vitest'
import { stableColor, compactNumber, compactTokens, compactCost } from '../theme/screen-palette'
import { useScreenEvents } from '../data/screen-events'
import type { ProviderCircuits } from '@/types'

describe('screen-palette 格式化', () => {
  it('compactNumber 万/亿口径', () => {
    expect(compactNumber(999)).toBe('999')
    expect(compactNumber(1284770)).toBe('128.5万')
    expect(compactNumber(123456789)).toBe('1.2亿')
    expect(compactNumber(123456789, 2)).toBe('1.23亿')
  })
  it('compactTokens M/B 口径', () => {
    expect(compactTokens(486_600_000)).toBe('486.6M')
    expect(compactTokens(1_250_000_000)).toBe('1.25B')
  })
  it('compactCost 人民币', () => {
    expect(compactCost(12856)).toBe('¥1.29万')
    expect(compactCost(999)).toBe('¥999')
  })
  it('stableColor 同名同色(跨刷新稳定)', () => {
    expect(stableColor('deepseek')).toBe(stableColor('deepseek'))
    expect(stableColor('deepseek')).not.toBe(stableColor('openai'))
  })
})

function snap(circuits: ProviderCircuits['circuits']): ProviderCircuits {
  return { server_now: '2026-11-30T12:00:00Z', circuits }
}

describe('useScreenEvents 熔断 diff', () => {
  it('新电路 → 熔断事件;消失 → 恢复事件;open→half_open → 探测事件', () => {
    const ev = useScreenEvents()
    ev.ingestCircuits(snap([]))
    expect(ev.events.length).toBe(0)

    ev.ingestCircuits(
      snap([
        {
          provider: 'openai',
          model: '',
          state: 'open',
          kind: 'persistent',
          recover_in_seconds: 60,
          open_count: 1,
        },
      ]),
    )
    expect(ev.events[0].type).toBe('circuitOpen')
    expect(ev.events[0].subject).toBe('openai')

    ev.ingestCircuits(
      snap([
        {
          provider: 'openai',
          model: '',
          state: 'half_open',
          kind: 'persistent',
          recover_in_seconds: 0,
          open_count: 1,
        },
      ]),
    )
    expect(ev.events[0].type).toBe('circuitHalfOpen')

    ev.ingestCircuits(snap([]))
    expect(ev.events[0].type).toBe('circuitClosed')

    // 首轮快照不产生事件(prev=null 只建基线)
    const ev2 = useScreenEvents()
    ev2.ingestCircuits(
      snap([
        {
          provider: 'x',
          model: '',
          state: 'open',
          kind: 'transient',
          recover_in_seconds: 30,
          open_count: 1,
        },
      ]),
    )
    expect(ev2.events.length).toBe(0)
  })

  it('事件上限 40 条', () => {
    const ev = useScreenEvents()
    ev.ingestCircuits(snap([]))
    for (let i = 0; i < 50; i++) {
      ev.ingestCircuits(
        snap([
          {
            provider: `p${i}`,
            model: '',
            state: 'open',
            kind: 'transient',
            recover_in_seconds: 30,
            open_count: 1,
          },
        ]),
      )
      ev.ingestCircuits(snap([]))
    }
    expect(ev.events.length).toBeLessThanOrEqual(40)
  })
})
