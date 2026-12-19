import type { DailyTrend } from '@/types'

export type HealthLevel = 'ok' | 'degraded' | 'critical'

/** 错误率/降级率判档的最小样本量:低于它比率无统计意义(10 个请求错 1 个 = 10%) */
export const HEALTH_MIN_SAMPLE = 50
/** 降级切换率阈值:窗口内 >1% 的请求发生路由切换才判 degraded(原为 >0 次,过敏) */
export const FALLBACK_RATE_THRESHOLD = 0.01

export interface HealthSummary {
  level: HealthLevel
  /** null = 无请求；否则 0-1 小数 */
  errorRate: number | null
  errorCount: number
  fallbackCount: number
  /** fallbackCount / totalRequests；totalRequests=0 时为 0 */
  fallbackRate: number
  retryCount: number
  guardrailCount: number
  /** prompt-cache 命中率 = 缓存读取 token 合计 ÷ 输入 token 合计(input 已含缓存读+写,
   * 后端计费口径);null = 窗口无输入 token。与大屏/日志详情/套餐面板同口径 */
  cacheHitRate: number | null
  totalRequests: number
  /** 窗口样本 < HEALTH_MIN_SAMPLE:错误率/降级率不参与判档(熔断不受限),UI 提示样本不足 */
  insufficient: boolean
}

/**
 * 从窗口内每日趋势推导健康状态(纯函数,供 health-band 消费)。
 *
 * level 规则:
 * - critical: 样本充足 且 errorRate >= 0.05
 * - degraded: 熔断 > 0(实时信号,不受样本量限制),
 *             或样本充足 且 errorRate >= 0.01,
 *             或样本充足 且 fallbackRate > 1%
 * - 其余 ok
 * 样本不足(< HEALTH_MIN_SAMPLE 且 >0)时错误率/降级率不判档——小窗口的比率
 * 放大曾导致「运行异常但供应商全绿」的误报。
 */
export function summarizeHealth(daily: DailyTrend[], activeCircuitCount: number): HealthSummary {
  let totalRequests = 0
  let inputTokens = 0
  let cacheReadTokens = 0
  let errorCount = 0
  let fallbackCount = 0
  let retryCount = 0
  let guardrailCount = 0

  for (const d of daily) {
    totalRequests += d.count ?? 0
    inputTokens += d.input_tokens ?? 0
    cacheReadTokens += d.cache_read_tokens ?? 0
    errorCount += d.error_count_daily ?? 0
    fallbackCount += d.fallback_count_daily ?? 0
    retryCount += d.retry_count_daily ?? 0
    guardrailCount += d.guardrail_count_daily ?? 0
  }

  const errorRate = totalRequests > 0 ? errorCount / totalRequests : null
  const cacheHitRate = inputTokens > 0 ? cacheReadTokens / inputTokens : null
  const fallbackRate = totalRequests > 0 ? fallbackCount / totalRequests : 0
  const insufficient = totalRequests > 0 && totalRequests < HEALTH_MIN_SAMPLE

  let level: HealthLevel = 'ok'
  if (!insufficient && errorRate !== null && errorRate >= 0.05) {
    level = 'critical'
  } else if (
    activeCircuitCount > 0 ||
    (!insufficient && errorRate !== null && errorRate >= 0.01) ||
    (!insufficient && fallbackRate > FALLBACK_RATE_THRESHOLD)
  ) {
    level = 'degraded'
  }

  return {
    level,
    errorRate,
    errorCount,
    fallbackCount,
    fallbackRate,
    retryCount,
    guardrailCount,
    cacheHitRate,
    totalRequests,
    insufficient,
  }
}
