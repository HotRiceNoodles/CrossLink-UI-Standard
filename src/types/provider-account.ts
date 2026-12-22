// Provider 账号池(plan-pool)— 后端 internal/model/provider_account.go 与 internal/admin/provider_accounts.go
// 一个供应商行挂多个上游账号,按套餐档位做计划感知路由(亲和性/配额窗口/冷却)。

// 配额配置:全字段 omitempty,0 = 不跟踪;空 {} = 零配置
export interface AccountQuotaConfig {
  limit_5h_requests?: number
  limit_5h_tokens?: number
  limit_weekly_requests?: number
  limit_weekly_tokens?: number
  limit_monthly_requests?: number
  limit_monthly_tokens?: number
  /** 软阈值 0.5-0.99;0/缺省 → 默认 0.90 */
  soft_threshold?: number
  /** "rolling_7d"(默认)| "calendar_week" */
  weekly_mode?: string
  /** 5h 超限冷却分钟(0-1440;0 → 默认 30) */
  cooldown_5h_minutes?: number
  /** 周超限冷却小时(0-192;0 → 默认 12) */
  cooldown_weekly_hours?: number
  /** 月超限冷却小时(0-768;0 → 默认 24) */
  cooldown_monthly_hours?: number
  /** 月费(记账/ROI 口径,不影响路由) */
  monthly_fee?: number
}

// 配额窗口实况(nil usage_ratio = 该窗口无限制跟踪)
export interface AccountQuotaWindow {
  requests: number
  tokens: number
  usage_ratio?: number | null
  mode?: string
}

export interface AccountQuotaView {
  w5h: AccountQuotaWindow
  week: AccountQuotaWindow
  month: AccountQuotaWindow
}

export interface AccountCooldownView {
  until: string
  remaining_seconds: number
  class: string
  reason: string
  source: 'upstream' | 'local' | string
}

// 六态可用性(后端判定优先级:disabled 最先,healthy 最后)
export type AccountAvailability =
  | 'healthy'
  | 'soft_limited'
  | 'hard_limited'
  | 'cooling_down'
  | 'auth_invalid'
  | 'disabled'

export interface ProviderAccount {
  id: number
  name: string
  key_prefix: string
  weight: number
  priority: number
  status: number
  plan_tier: string
  quota_config: AccountQuotaConfig
  extra_headers: Record<string, string>
  availability: AccountAvailability | string
  quota?: AccountQuotaView | null
  cooldown?: AccountCooldownView | null
  last_used_at?: string | null
  created_at: string
}

// 汇总六值(hard_limited 不入桶,行级 availability 呈现)
export interface AccountPoolSummary {
  total: number
  healthy: number
  soft_limited: number
  cooling_down: number
  auth_invalid: number
  disabled: number
}

export interface AccountPoolResponse {
  plan_mode: boolean
  server_now: string
  summary: AccountPoolSummary
  accounts: ProviderAccount[]
}

// 创建/更新输入(更新时空 api_key 保留原密钥)
export interface AccountInput {
  name: string
  api_key?: string
  weight?: number
  priority?: number
  status?: number
  plan_tier?: string
  quota_config?: AccountQuotaConfig
  extra_headers?: Record<string, string>
}

// ---- 套餐预设(GET /providers/plan-presets)----
export interface PlanPresetAdapter {
  type: string
  base_url: string
  recommended?: boolean
}

export interface PlanPresetTier {
  /** 存入账号的 plan_tier */
  id: string
  name: string
  name_en?: string
  /** 价格在 quota.monthly_fee;最低档在前 */
  quota: AccountQuotaConfig
}

export interface PlanPreset {
  id: string
  name: string
  name_en?: string
  vendor?: string
  region?: string
  adapters: PlanPresetAdapter[]
  allowed_extensions?: string[]
  key_prefix?: string
  quota_template: AccountQuotaConfig
  tiers?: PlanPresetTier[]
  currency?: string
}

// ---- 批量添加 ----
export interface AccountBatchInput {
  /** 每行 "name,key" 或 "key";空行与 # 注释忽略;≤500 行 */
  lines: string
  default_name_prefix?: string
  plan_tier?: string
  weight?: number
  priority?: number
  quota_config?: AccountQuotaConfig
  extra_headers?: Record<string, string>
}

export interface AccountBatchResult {
  created: number
  skipped: { line: number; name?: string; reason: string }[]
  errors: { line: number; error: string }[]
  accounts: ProviderAccount[]
}

// ---- 单账号测试 ----
export interface AccountTestResult {
  success: boolean
  status?: number
  latency_ms?: number
  model?: string
  error?: string
  reason?: string
  account?: { id: number; name: string; cooling_down: boolean }
}

// ---- 模型批量同步 ----
export interface BatchSyncModelInput {
  model_name: string
  provider_model?: string
  /** 每千 Token 单价（见 ProviderModel.input_price）；null = 不更新价格 */
  input_price?: number | null
  output_price?: number | null
  max_context?: number | null
  modality?: string
}

export interface BatchSyncInput {
  models: BatchSyncModelInput[]
  defaults?: {
    weight?: number
    priority?: number
    allowed_extensions?: string[]
    update_catalog?: boolean
    enable_wildcard?: boolean
    wildcard_allowlist?: string[]
  }
}

export interface BatchSyncResult {
  upserted: number
  skipped: number
  errors: { model: string; error: string }[]
  catalog_updated: boolean
  wildcard_enabled: boolean
}

// ---- 套餐执行报表(GET /usage/plan-summary)----
// 聚合排除 route_type='test';accounts 为持久化状态(非实时)
export interface PlanPoolSummaryRow {
  provider_id: number
  provider_name: string
  accounts: { total: number; enabled: number; cooling_down: number }
  requests: number
  in_plan_requests: number
  failed_requests: number
  overflow_requests: number
  overflow_rate: number
  overflow_cost: number
  /** 池内账号 quota_config.monthly_fee 之和 */
  monthly_fee: number
  affinity: { hits: number; misses: number; hit_rate: number }
  prompt_cache: { hit_rate: number }
  input_tokens: number
  cache_read_tokens: number
}

export interface PlanSummaryResponse {
  server_now: string
  from: string
  to: string
  pools: PlanPoolSummaryRow[]
}
