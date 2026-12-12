import type { DailyTrend } from '@/types'

export type HealthLevel = 'ok' | 'degraded' | 'critical'

export interface HealthSummary {
  level: HealthLevel
  /** null = 无请求；否则 0-1 小数 */
  errorRate: number | null
  errorCount: number
  fallbackCount: number
  retryCount: number
  guardrailCount: number
  /** cache_requests 合计 / 请求合计；null = 无请求 */
  cacheHitRate: number | null
  totalRequests: number
}

/**
 * 从窗口内每日趋势推导健康状态(纯函数,供 health-band 消费)。
 *
 * level 规则:
 * - critical: errorRate >= 0.05
 * - degraded: 熔断 > 0,或 0.01 <= errorRate < 0.05,或 fallbackCount > 0
 * - 其余 ok
 */
export function summarizeHealth(daily: DailyTrend[], activeCircuitCount: number): HealthSummary {
  let totalRequests = 0
  let cacheRequests = 0
  let errorCount = 0
  let fallbackCount = 0
  let retryCount = 0
  let guardrailCount = 0

  for (const d of daily) {
    totalRequests += d.count ?? 0
    cacheRequests += d.cache_requests ?? 0
    errorCount += d.error_count_daily ?? 0
    fallbackCount += d.fallback_count_daily ?? 0
    retryCount += d.retry_count_daily ?? 0
    guardrailCount += d.guardrail_count_daily ?? 0
  }

  const errorRate = totalRequests > 0 ? errorCount / totalRequests : null
  const cacheHitRate = totalRequests > 0 ? cacheRequests / totalRequests : null

  let level: HealthLevel = 'ok'
  if (errorRate !== null && errorRate >= 0.05) {
    level = 'critical'
  } else if (
    activeCircuitCount > 0 ||
    (errorRate !== null && errorRate >= 0.01) ||
    fallbackCount > 0
  ) {
    level = 'degraded'
  }

  return {
    level,
    errorRate,
    errorCount,
    fallbackCount,
    retryCount,
    guardrailCount,
    cacheHitRate,
    totalRequests,
  }
}
