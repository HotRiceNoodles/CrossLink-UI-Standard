import { describe, expect, it } from 'vitest'
import type { DailyTrend } from '@/types'
import { FALLBACK_RATE_THRESHOLD, HEALTH_MIN_SAMPLE, summarizeHealth } from '../health'

function day(overrides: Partial<DailyTrend> = {}): DailyTrend {
  return { date: '2026-12-12', count: 0, tokens: 0, cost: 0, ...overrides }
}

describe('summarizeHealth', () => {
  it('returns null rates and ok level for an empty window', () => {
    const summary = summarizeHealth([], 0)
    expect(summary).toEqual({
      level: 'ok',
      errorRate: null,
      errorCount: 0,
      fallbackCount: 0,
      fallbackRate: 0,
      retryCount: 0,
      guardrailCount: 0,
      cacheHitRate: null,
      totalRequests: 0,
      insufficient: false,
    })
  })

  it('returns null rates when the window has requests summing to zero', () => {
    const summary = summarizeHealth([day({ count: 0 })], 0)
    expect(summary.errorRate).toBeNull()
    expect(summary.cacheHitRate).toBeNull()
    expect(summary.level).toBe('ok')
  })

  it('sums counters across days, treating undefined optional fields as 0', () => {
    const summary = summarizeHealth(
      [
        day({
          count: 100,
          input_tokens: 1000,
          cache_read_tokens: 400,
          error_count_daily: 2,
          fallback_count_daily: 1,
          retry_count_daily: 3,
          guardrail_count_daily: 4,
        }),
        day({ count: 50, input_tokens: 500, cache_read_tokens: 300, error_count_daily: 1 }),
      ],
      0,
    )
    expect(summary.totalRequests).toBe(150)
    expect(summary.errorCount).toBe(3)
    expect(summary.fallbackCount).toBe(1)
    expect(summary.retryCount).toBe(3)
    expect(summary.guardrailCount).toBe(4)
    expect(summary.errorRate).toBeCloseTo(0.02)
    // token 口径:读取 700 / 输入 1500
    expect(summary.cacheHitRate).toBeCloseTo(700 / 1500)
    // 2% error rate → degraded
    expect(summary.level).toBe('degraded')
  })

  describe('level boundaries', () => {
    it('is ok when error rate is below 1%', () => {
      const summary = summarizeHealth([day({ count: 1000, error_count_daily: 9 })], 0)
      expect(summary.errorRate).toBeCloseTo(0.009)
      expect(summary.level).toBe('ok')
    })

    it('is degraded when error rate is exactly 1%', () => {
      const summary = summarizeHealth([day({ count: 100, error_count_daily: 1 })], 0)
      expect(summary.errorRate).toBe(0.01)
      expect(summary.level).toBe('degraded')
    })

    it('is degraded when error rate is just below 5%', () => {
      const summary = summarizeHealth([day({ count: 1000, error_count_daily: 49 })], 0)
      expect(summary.errorRate).toBeCloseTo(0.049)
      expect(summary.level).toBe('degraded')
    })

    it('is critical when error rate is exactly 5%', () => {
      const summary = summarizeHealth([day({ count: 100, error_count_daily: 5 })], 0)
      expect(summary.errorRate).toBe(0.05)
      expect(summary.level).toBe('critical')
    })

    it('is critical when error rate exceeds 5%', () => {
      const summary = summarizeHealth([day({ count: 100, error_count_daily: 6 })], 0)
      expect(summary.level).toBe('critical')
    })
  })

  it('is degraded when circuits are active even with zero errors', () => {
    const summary = summarizeHealth([day({ count: 100 })], 2)
    expect(summary.errorRate).toBe(0)
    expect(summary.level).toBe('degraded')
  })

  it('stays critical when circuits are active and error rate >= 5%', () => {
    const summary = summarizeHealth([day({ count: 100, error_count_daily: 5 })], 2)
    expect(summary.level).toBe('critical')
  })

  it('is degraded when the fallback rate exceeds 1% (2 switches on 100 requests)', () => {
    const summary = summarizeHealth([day({ count: 100, fallback_count_daily: 2 })], 0)
    expect(summary.errorRate).toBe(0)
    expect(summary.fallbackRate).toBeGreaterThan(FALLBACK_RATE_THRESHOLD)
    expect(summary.level).toBe('degraded')
  })

  it('is degraded with null rates when circuits are active and the window is empty', () => {
    const summary = summarizeHealth([], 2)
    expect(summary.level).toBe('degraded')
    expect(summary.errorRate).toBeNull()
    expect(summary.cacheHitRate).toBeNull()
  })

  it('treats an undefined count like 0 (rates stay null)', () => {
    const summary = summarizeHealth(
      [day({ count: undefined as unknown as number, cache_requests: 5 })],
      0,
    )
    expect(summary.totalRequests).toBe(0)
    expect(summary.errorRate).toBeNull()
    expect(summary.cacheHitRate).toBeNull()
  })

  it('distinguishes cacheHitRate 0 (input tokens but no cache reads) from null (no input tokens)', () => {
    // input tokens exist, cache reads undefined → 0, not null
    const hit0 = summarizeHealth([day({ count: 100, input_tokens: 800 })], 0)
    expect(hit0.cacheHitRate).toBe(0)
    // no input tokens at all (empty window or legacy payload without token fields) → null
    const noData = summarizeHealth([day({ count: 0 })], 0)
    expect(noData.cacheHitRate).toBeNull()
    const legacyPayload = summarizeHealth([day({ count: 100 })], 0)
    expect(legacyPayload.cacheHitRate).toBeNull()
  })
})

describe('summarizeHealth 判档守卫（小样本 / 降级比率）', () => {
  it('样本不足时高错误率不判档（10 个请求错 1 个不再「运行异常」）', () => {
    const summary = summarizeHealth([day({ count: 10, error_count_daily: 1 })], 0)
    expect(summary.totalRequests).toBeLessThan(HEALTH_MIN_SAMPLE)
    expect(summary.insufficient).toBe(true)
    expect(summary.level).toBe('ok')
  })

  it('样本不足时降级切换同样不判档', () => {
    const summary = summarizeHealth([day({ count: 5, fallback_count_daily: 5 })], 0)
    expect(summary.insufficient).toBe(true)
    expect(summary.level).toBe('ok')
  })

  it('熔断是实时信号：样本不足时仍判 degraded', () => {
    const summary = summarizeHealth([day({ count: 3 })], 2)
    expect(summary.insufficient).toBe(true)
    expect(summary.level).toBe('degraded')
  })

  it('样本达到阈值后恢复判档', () => {
    const summary = summarizeHealth(
      [day({ count: HEALTH_MIN_SAMPLE, error_count_daily: HEALTH_MIN_SAMPLE })],
      0,
    )
    expect(summary.insufficient).toBe(false)
    expect(summary.level).toBe('critical')
  })

  it('大样本下单次降级切换（比率 ≤1%）不再触发 degraded', () => {
    const summary = summarizeHealth([day({ count: 1000, fallback_count_daily: 1 })], 0)
    expect(summary.fallbackRate).toBeLessThanOrEqual(FALLBACK_RATE_THRESHOLD)
    expect(summary.level).toBe('ok')
  })
})
