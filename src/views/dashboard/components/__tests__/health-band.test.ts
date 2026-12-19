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
    fallbackRate: 0,
    retryCount: 0,
    guardrailCount: 0,
    cacheHitRate: null,
    totalRequests: 0,
    insufficient: false,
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

  it('providerOnline: 3 时副行渲染 {n} 插值（默认 en-US locale）', () => {
    const sub = mountBand({ providerOnline: 3 }).find('.status-sub')
    expect(sub.text()).toContain('3 providers online')
  })

  it('点击徽章区 emit status-click', () => {
    const wrapper = mountBand()
    wrapper.find('.status-badge').trigger('click')
    expect(wrapper.emitted('status-click')).toHaveLength(1)
  })

  it('异常/降级且有窗口时渲染错误日志下钻链接，ok 时不渲染', () => {
    const win = { start_date: '2026-12-01', end_date: '2026-12-07' }
    const critical = mountBand({
      summary: summary({ level: 'critical', errorRate: 0.08 }),
      errorWindow: win,
    })
    expect(critical.find('.error-drill').exists()).toBe(true)

    const ok = mountBand({ summary: summary(), errorWindow: win })
    expect(ok.find('.error-drill').exists()).toBe(false)
  })

  it('样本不足时副行显示提示', () => {
    const wrapper = mountBand({ summary: summary({ insufficient: true, totalRequests: 12 }) })
    expect(wrapper.find('.status-sub').text()).toContain('Low sample')
  })

  it('Enter/Space keydown 也 emit status-click', async () => {
    const wrapper = mountBand()
    const badge = wrapper.find('.status-badge')
    await badge.trigger('keydown.enter')
    await badge.trigger('keydown.space')
    expect(wrapper.emitted('status-click')).toHaveLength(2)
  })
})

describe('health-band KPI 空态与 clamp', () => {
  it('errorRate 为 null 时成功率显示空态 —', () => {
    const wrapper = mountBand({ summary: summary({ errorRate: null }) })
    expect(wrapper.find('.kpi-value-empty').exists()).toBe(true)
  })

  it('cacheHitRate 超过 1 时显示层 clamp 到 100%', () => {
    const wrapper = mountBand({ summary: summary({ cacheHitRate: 1.2 }) })
    // 次级行顺序：活跃密钥 / TTFT / 缓存命中率 / 降级 / 重试 / 护栏
    const values = wrapper.findAll('.secondary-row .stat-value').map((v) => v.text())
    expect(values[2]).toBe('100.0%')
  })

  it('cacheHitRate 为 null 时显示 —', () => {
    const wrapper = mountBand({ summary: summary({ cacheHitRate: null }) })
    const values = wrapper.findAll('.secondary-row .stat-value').map((v) => v.text())
    expect(values[2]).toBe('—')
  })

  it('非零次级计数按数值渲染（默认 en-US locale）', () => {
    const wrapper = mountBand({
      summary: summary({ fallbackCount: 12, retryCount: 345, guardrailCount: 6 }),
    })
    const values = wrapper.findAll('.secondary-row .stat-value').map((v) => v.text())
    expect(values).toEqual(['—', '—', '—', '12', '345', '6'])
  })

  it('keyStats 与 ttftMs 填充活跃密钥与首 Token 延迟', () => {
    const wrapper = mountBand({
      keyStats: { active: 8, total: 24 },
      ttftMs: 420,
    })
    const values = wrapper.findAll('.secondary-row .stat-value').map((v) => v.text())
    expect(values[0]).toBe('8 / 24')
    expect(values[1]).toBe('420ms')
  })
})
