import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import KpiCards from '../components/kpi-cards.vue'
import type { UsageStats } from '@/types'

// 后端的 cost_per_1k_tokens 是每千 Token 成本；运营统计页按每百万展示，
// 与模型价格的口径一致（见 src/utils/price.ts）。

function stats(overrides: Partial<UsageStats> = {}): UsageStats {
  return {
    total_requests: 1000,
    total_tokens: 500000,
    total_cost: 1.05,
    avg_latency_ms: 800,
    currency: 'CNY',
    cost_per_1k_tokens: 0.0021,
    ...overrides,
  }
}

function mountCards(s: UsageStats) {
  return mount(KpiCards, { props: { stats: s }, global: { plugins: [i18n, ArcoVue] } })
}

function secondaryValues(wrapper: ReturnType<typeof mountCards>) {
  return wrapper.findAll('.kpi-card--secondary').map((c) => c.text())
}

describe('usage-statistics 单 Token 成本按每百万展示', () => {
  it('每千 0.0021 → 每百万 ¥2.1，标签带单位', () => {
    const cards = secondaryValues(mountCards(stats()))
    expect(cards.some((c) => c.includes('Cost / 1M Tokens'))).toBe(true)
    expect(cards.some((c) => c.includes('¥2.1'))).toBe(true)
  })

  it('不再出现每千口径的数值与文案', () => {
    const cards = secondaryValues(mountCards(stats()))
    expect(cards.some((c) => c.includes('¥0.0021'))).toBe(false)
    expect(cards.some((c) => c.includes('1K'))).toBe(false)
  })

  it('币种跟随部署结算币种', () => {
    const cards = secondaryValues(
      mountCards(stats({ currency: 'USD', cost_per_1k_tokens: 0.000075 })),
    )
    expect(cards.some((c) => c.includes('$0.075'))).toBe(true)
  })
})
