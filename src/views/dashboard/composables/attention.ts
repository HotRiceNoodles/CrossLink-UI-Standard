import type { APIKey, KeyUsageSummary } from '@/types'
import type { ReadinessCheck, ReadinessSeverity } from '@/types/readiness'

export interface BudgetAttention {
  keyId: number
  keyName: string
  /** 预算周期，用于「日/周/月预算已用 x%」文案 */
  period: 'day' | 'week' | 'month'
  usage: number
  budget: number
  /** usage/budget, 0-1+（超支可大于 1，不做钳制） */
  ratio: number
}

const PERIOD_COST_FIELD: Readonly<
  Record<'day' | 'week' | 'month', 'day_cost' | 'week_cost' | 'month_cost'>
> = {
  day: 'day_cost',
  week: 'week_cost',
  month: 'month_cost',
}

type BudgetPeriod = keyof typeof PERIOD_COST_FIELD

function costFieldFor(period: string): 'day_cost' | 'week_cost' | 'month_cost' | null {
  // hasOwnProperty.call 而非 Object.hasOwn：后者需要 es2022 lib，超出当前 tsconfig 目标
  return Object.prototype.hasOwnProperty.call(PERIOD_COST_FIELD, period)
    ? PERIOD_COST_FIELD[period as BudgetPeriod]
    : null
}

const RATIO_THRESHOLD = 0.8

const SEVERITY_ORDER: Record<ReadinessSeverity, number> = { danger: 0, warn: 1, info: 2, ok: 3 }

/**
 * 收集预算使用率需要关注的 key（纯函数，供 attention-panel 消费）。
 *
 * 规则:
 * - 仅 max_budget > 0 的 key 参与
 * - budget_period 须为 day/week/month，按对应 {period}_cost 取用量；
 *   未知 period 跳过（不猜测）
 * - 无匹配 KeyUsageSummary 行（无流量）的 key 跳过
 * - ratio = usage / budget >= 0.8 收录，按 ratio 降序
 */
export function collectBudgetAttentions(
  keys: APIKey[],
  usage: KeyUsageSummary[],
): BudgetAttention[] {
  const usageByKey = new Map(usage.map((u) => [u.api_key_id, u]))

  const attentions: BudgetAttention[] = []
  for (const k of keys) {
    if (!k.max_budget || k.max_budget <= 0) continue
    const costField = costFieldFor(k.budget_period)
    if (!costField) continue
    const u = usageByKey.get(k.id)
    if (!u) continue

    const used = u[costField]
    const ratio = used / k.max_budget
    if (ratio < RATIO_THRESHOLD) continue

    attentions.push({
      keyId: k.id,
      keyName: k.name,
      period: k.budget_period as BudgetPeriod,
      usage: used,
      budget: k.max_budget,
      ratio,
    })
  }

  attentions.sort((a, b) => b.ratio - a.ratio)
  return attentions
}

/**
 * 过滤需要关注的 readiness 检查项（纯函数）：保留 danger/warn，danger 优先，
 * 同级保持原有顺序。
 */
export function collectReadinessAttentions(checks: ReadinessCheck[]): ReadinessCheck[] {
  return checks
    .filter((c) => c.severity === 'danger' || c.severity === 'warn')
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
}
