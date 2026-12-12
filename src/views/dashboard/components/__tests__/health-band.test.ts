import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import HealthBand from '../health-band.vue'
import type { HealthSummary } from '../../composables/health'
import type { UsageStats } from '@/types'

function summary(overrides: Partial<HealthSummary> = {}): HealthSummary {
  return {
    level: 'ok',
    errorRate: 0,
    errorCount: 0,
    fallbackCount: 0,
    retryCount: 0,
    guardrailCount: 0,
    cacheHitRate: null,
    totalRequests: 0,
    ...overrides,
  }
}

function stats(overrides: Partial<UsageStats> = {}): UsageStats {
  return {
    total_requests: 1000,
    total_tokens: 2000,
    total_cost: 3.5,
    avg_latency_ms: 850,
    currency: 'CNY',
    ...overrides,
  }
}

function mountBand(props: Record<string, unknown> = {}) {
  return mount(HealthBand, {
    props: {
      summary: summary(),
      stats: stats(),
      circuitCount: 0,
      currency: 'CNY',
      rangeDays: 7,
      ...props,
    },
    global: { plugins: [i18n, ArcoVue] },
  })
}

describe('health-band 状态徽章', () => {
  it.each([
    ['ok', 'status-ok'],
    ['degraded', 'status-degraded'],
    ['critical', 'status-critical'],
  ] as const)('level=%s → %s', (level, expected) => {
    expect(
      mountBand({ summary: summary({ level }) })
        .find('.status-badge')
        .classes(),
    ).toContain(expected)
  })

  it('providerOnline 为 null 时副行显示 —', () => {
    const sub = mountBand({ providerOnline: null }).find('.status-sub')
    expect(sub.text()).toContain('—')
  })

  it('点击徽章区 emit status-click', () => {
    const wrapper = mountBand()
    wrapper.find('.status-badge').trigger('click')
    expect(wrapper.emitted('status-click')).toHaveLength(1)
  })
})

describe('health-band KPI 空态与 clamp', () => {
  it('errorRate 为 null 时成功率显示空态 —', () => {
    const wrapper = mountBand({ summary: summary({ errorRate: null }) })
    expect(wrapper.find('.kpi-value-empty').exists()).toBe(true)
  })

  it('cacheHitRate 超过 1 时显示层 clamp 到 100%', () => {
    const wrapper = mountBand({ summary: summary({ cacheHitRate: 1.2 }) })
    expect(wrapper.find('.secondary-row .stat-value').text()).toBe('100.0%')
  })

  it('cacheHitRate 为 null 时显示 —', () => {
    const wrapper = mountBand({ summary: summary({ cacheHitRate: null }) })
    expect(wrapper.find('.secondary-row .stat-value').text()).toBe('—')
  })
})
