// API response wrapper
export interface ApiResponse<T = unknown> {
  data: T
  error?: string
  error_code?: string
  pagination?: Pagination
}

export interface Pagination {
  total: number
  page: number
  page_size: number
}

// Captcha (slider puzzle)
export interface CaptchaPoint {
  x: number
  y: number
  t: number // ms since drag start
}

export interface CaptchaAnswer {
  final_x: number
  points: CaptchaPoint[]
}

export interface CaptchaChallenge {
  captcha_id: string
  provider: string
  bg_image: string // base64 PNG (no data: prefix)
  puzzle_image: string // base64 PNG (no data: prefix)
  bg_width: number
  bg_height: number
  gap_y: number
}

// Auth
export interface LoginRequest {
  username: string
  password: string
  captcha_id?: string
  captcha_answer?: CaptchaAnswer
}

export interface LoginResponse {
  token: string
  user: User
  permissions: string[]
  tier: string
  setup_needed?: boolean
}

export interface User {
  id: number
  username: string
  display_name: string
  role_id: number
  role_name: string
  org_id: number | null
  org_name: string | null
  org_role: string | null
  force_password_change?: boolean
}

export interface OrgContext {
  orgId: number
  orgName: string
  orgRole: string
}

export interface SwitchOrgResponse {
  token: string
  org_id: number
  org_name: string
  org_display_name: string
}

// 工具审计对象（完整版后端形态；cost = 每工具单价）
export interface ToolsUsedAudit {
  requested?: string[]
  executed?: string[]
  cost?: Record<string, number>
}

// GET /system/install-summary — 安装期参数摘要（system:view 只读）
export interface InstallSummaryItem {
  param: string
  label: string
  status: string
  value: string
  /** 敏感参数不回传值 */
  secret: boolean
  /** 该参数如何被部署锁定（如"一次写入,改需重新部署"） */
  locked: string
  source: string
  fix?: string
}

export interface InstallSummary {
  items: InstallSummaryItem[]
  /** 结算币种来源（env/config/db/default） */
  currency_source: string
  healthy: boolean
  setup_wizard?: unknown
}

// GET /gateway/capabilities — 运行中网关准入的协议面（代码级表只读镜像）。
// 模型表单用 dialect_params 渲染「允许转发的扩展参数」勾选项
export interface GatewayCapabilities {
  beta_tokens: string[]
  dialect_params: string[]
  anthropic_effort_versions: string[]
}

// Provider
export interface Adapter {
  type: string
  display_name: string
  description: string
  needs_base_url: boolean
  needs_api_key: boolean
  base_url_default: string
  protocol_base_urls: Record<string, string>
  capabilities: string[]
  extra_fields: AdapterField[]
  minimum_tier: string
}

// 与后端 provider.AdapterField 对齐（internal/provider/adapter_registry.go）
export interface AdapterField {
  name: string
  label: string
  type: 'text' | 'password' | 'select' | 'number' | 'textarea' | 'switch'
  required: boolean
  placeholder: string
  default_value: string
  options?: { label: string; value: string }[]
  secret: boolean
  show_when?: string
}

export interface Provider {
  id: number
  name: string
  display_name: string
  adapter_type: string
  base_url: string
  api_key: string
  extra_config: Record<string, unknown>
  status: number
  created_at: string
  updated_at: string
}

export interface ProviderCreateRequest {
  name: string
  display_name: string
  adapter_type: string
  base_url?: string
  api_key?: string
  extra_config?: Record<string, unknown>
}

// 运行时熔断（GET /providers/health 只读快照；closed 不返回——无运营意义）
export interface ProviderCircuit {
  provider: string
  /** "" = 账号级电路（整供应商）；非空 = 模型级 */
  model: string
  state: 'open' | 'half_open'
  kind: 'persistent' | 'transient'
  open_until?: string | null
  /** 半开预计自动恢复剩余秒数；half_open = 0（已可被试探） */
  recover_in_seconds: number
  open_count: number
  error_type?: string
  error_message?: string
}

export interface ProviderCircuits {
  /** 进程时钟，多实例下供无偏倒计时 */
  server_now: string
  circuits: ProviderCircuit[]
}

// POST /providers/:id/models/remote — 保存态供应商的远端目录枚举
// （失败路径也返回 200 + success:false，需按字段判断）
export interface RemoteModelsResult {
  success: boolean
  /** false = 适配器无目录端点（如 azure），回落手动映射 */
  models_supported: boolean
  latency_ms?: number
  error?: string
  models?: RemoteModelItem[]
}

export interface RemoteModelItem {
  id: string
  owned_by?: string
}

// Model
export interface ProviderModel {
  id: number
  provider_id: number
  model_name: string
  provider_model: string
  weight: number
  priority: number
  status: number
  max_context: number | null
  /**
   * 单价按每千 Token 计（后端 DECIMAL(10,6) 与所有计费公式均如此）；null = 未设置。
   * 前端一律按每百万 Token 录入/展示，换算只走 utils/price，不要在调用处手写 ×1000。
   * 单币种设计：价格以部署唯一结算币种计价（system_settings.billing_currency，
   * 首装一次写入）——不再有按模型的币种列。
   */
  input_price: number | null
  output_price: number | null
  /**
   * modality：该映射服务的端点族；'' = 未分类（端点无关，兼容语义），
   * 显式值为硬门禁——不兼容端点以 modality_mismatch 拒绝。
   */
  modality?: string
  routing_strategy: string
  extra_config: Record<string, unknown>
  created_at: string
  updated_at: string
  provider?: Provider
}

export interface ModelCreateRequest {
  provider_id: number
  model_name: string
  provider_model: string
  weight?: number
  priority?: number
  status?: number
  max_context?: number | null
  /** 每千 Token 单价（见 ProviderModel.input_price）；null = 未设置 / 保持不变 */
  input_price?: number | null
  output_price?: number | null
  modality?: string
  routing_strategy?: string
  extra_config?: Record<string, unknown>
}

// Error Classification Rule (/admin/api/error-rules)
// Mirrors backend ErrorClassificationRule in internal/model/error_rule.go.
export interface ErrorRule {
  id: number
  match_field: 'status' | 'code' | 'type' | 'message'
  pattern: string
  classification: string // currently only 'quota'
  provider_type: string | null // null = global (all providers)
  scope: 'account' | 'model'
  priority: number // lower = higher priority, default 100
  enabled: boolean
  created_at: string
  updated_at: string
}

export interface ErrorRuleCreateRequest {
  match_field?: ErrorRule['match_field']
  pattern?: string
  classification?: string
  provider_type?: string | null
  scope?: ErrorRule['scope']
  priority?: number
  enabled?: boolean
}

// API Key
export interface APIKey {
  id: number
  name: string
  key_prefix: string
  status: number
  allowed_models: string[]
  allowed_routes: string[]
  tpm_limit: number
  rpm_limit: number
  max_budget: number | null
  budget_period: string
  max_calls: number
  call_period: string
  expires_at: string | null
  created_at: string
  updated_at: string
  last_used_at: string | null
  created_by: string
  created_by_id: number
  team_id: number | null
  /** 'native' = 网关生成；'imported' = 原值注册的厂商密钥（equal-value key）。旧后端不返回。 */
  key_source?: string
  source_vendor?: string
}

export interface KeyCreateRequest {
  name: string
  allowed_models?: string[]
  allowed_routes?: string[]
  tpm_limit?: number
  rpm_limit?: number
  max_budget?: number | null
  budget_period?: string
  max_calls?: number
  call_period?: string
  /** ISO8601；null/不传 = 永久有效。编辑态无法改回永久，后端会忽略 null。 */
  expires_at?: string | null
}

export interface KeyCreateResponse {
  key: string
  key_prefix: string
  message: string
}

// Key import (equal-value vendor keys)
export type KeyVendor = 'openai' | 'anthropic' | 'gemini' | 'azure' | 'other'

export interface KeyImportItem {
  key: string
  name?: string
  /** 选填：仅作来源记录（轮换时提示去哪家吊销），无网关运行时语义。 */
  vendor?: KeyVendor
  /** 选填：限制 Key 可调用的协议入口；留空 = openai/anthropic 两种均可。 */
  protocol?: 'openai' | 'anthropic'
  allowed_models?: string[]
}

export interface KeyImportRequest {
  keys: KeyImportItem[]
}

export type KeyImportResultStatus =
  | 'created'
  | 'duplicate'
  | 'invalid'
  | 'model_not_found'
  | 'failed'

export interface KeyImportResult {
  index: number
  name?: string
  status: KeyImportResultStatus
  key_prefix?: string
  key_id?: number
  existing_key_id?: number
  reason?: string
  missing_models?: string[]
}

export interface KeyImportResponse {
  created: number
  results: KeyImportResult[]
}

// ---- 归因聚合(GET /usage/attribution;by=project|application|cost_center|user)----
// ID 0 = 未归属桶(该维度无值的请求);ID>0 且 deleted=true = 主数据已删但历史用量仍可达
export interface AttributionStat {
  id: number
  name: string
  deleted: boolean
  total_requests: number
  total_tokens: number
  total_cost: number
  total_billable_cost: number
  input_tokens: number
  cache_read_tokens: number
  cache_creation_tokens: number
  cache_requests: number
  cache_discount: number
}

export interface AttributionResponse {
  data: AttributionStat[]
  currency: string
  pagination: { total: number; page: number; page_size: number }
}

// ---- 会话聚合(GET /usage/sessions;服务端分页/排序)----
export interface UsageSessionRow {
  session_id: string
  first_at: string
  last_at: string
  requests: number
  errors: number
  input_tokens: number
  output_tokens: number
  total_tokens: number
  /** 上游成本;非管理员视角下等于 billable_cost */
  cost: number
  billable_cost: number
  api_key_id?: number | null
  api_key_name?: string
  team_id?: number | null
  team_name?: string
  currency: string
}

export interface UsageSessionsResponse {
  data: UsageSessionRow[]
  without_session_count: number
  pagination: { total: number; page: number; page_size: number }
}

// ---- 对账预览(GET /usage/reconciliation;JSON,不写导出审计)----
// cost_basis='dual'(管理员)时 upstream_cost/profit 可用;'billable' 时被掩码省略
export interface ReconciliationRow {
  api_key_id?: number | null
  key_name: string
  key_prefix: string
  model_used: string
  requests: number
  input_tokens: number
  output_tokens: number
  image_count: number
  upstream_cost?: number | null
  billable_cost: number
  profit?: number | null
  cache_read_tokens: number
  cache_creation_tokens: number
  cache_discount?: number | null
}

export interface ReconciliationPreview {
  start_date: string
  end_date: string
  currency: string
  cost_basis: 'billable' | 'dual'
  rows: ReconciliationRow[]
}

// POST /keys/transfer — 把 key 所有权转给同组织另一活跃用户(可选换团队)
export interface KeyTransferRequest {
  key_ids: number[]
  target_user_id: number
  target_team_id?: number | null
}

// GET /keys/usage-summary — 按 key 聚合的日/ISO 周/月 用量与计费成本
// （与预算、对账同口径；供 key 列表的预算进度列消费）
export interface KeyUsageSummary {
  api_key_id: number
  day_requests: number
  day_cost: number
  week_requests: number
  week_cost: number
  month_requests: number
  month_cost: number
}

// GET/PUT /user/profile — 个人中心自助资料（display_name/email 自助修改）
export interface UserProfile {
  id: number
  username: string
  display_name: string
  role_name: string
  email?: string
  created_at: string | null
  last_login_at: string | null
}

export interface UserProfileUpdateRequest {
  display_name?: string
  email?: string
}

// Usage
// NOTE: the backend `/usage/stats` handler returns far more fields than the
// dashboard previously modeled. All extended fields are optional so partial
// payloads (e.g. org-scoped queries that omit member_count/total_api_keys)
// still type-check.
export interface UsageStats {
  total_requests: number
  total_tokens: number
  total_cost: number
  avg_latency_ms: number
  /** 部署唯一结算币种（单币种设计，替代原 cost_by_currency） */
  currency: string
  // —— 缓存观测（prompt-cache / 响应缓存两套口径）——
  cache_read_tokens?: number
  cache_creation_tokens?: number
  /** prompt-cache 命中请求数（cache_read_tokens > 0） */
  cache_requests?: number
  /** prompt-cache 折扣额（成本口径，signed）；rows=0 = 该窗口尚无记录 */
  cache_discount?: number
  cache_discount_rows?: number
  /** 网关响应缓存 HIT 请求数 */
  cache_hit_requests?: number
  cache_hit_discount?: number
  cache_hit_discount_rows?: number
  organization_count?: number
  member_count?: number
  total_api_keys?: number
  // — extended fields (already returned by the backend) —
  total_sessions?: number
  input_tokens?: number
  output_tokens?: number
  reasoning_tokens?: number
  cost_per_1k_tokens?: number
  cost_per_request?: number
  avg_first_token_ms?: number
  error_rate?: number
  active_api_keys?: number
  fallback_rate?: number
  retry_rate?: number
  guardrail_block_rate?: number
  // NOT aggregated by the backend's /usage/stats today (only single usage logs
  // carry them), so the cache panel reading these always shows 0.
  cache_creation_1h_tokens?: number
  engine_cache_created_tokens?: number
}

// DataLens OLAP query engine (Pro+). Mirrors backend QueryParams/QueryResult
// in internal/admin/datalens.go and internal/repository/datalens_store.go.
export type DataLensDimensionKey =
  | 'time'
  | 'model'
  | 'team'
  | 'key'
  | 'provider'
  | 'status'
  | 'currency'
export type DataLensMetricKey =
  | 'requests'
  | 'cost'
  | 'input_tokens'
  | 'output_tokens'
  | 'total_tokens'
  | 'reasoning_tokens'
  | 'cache_read_tokens'
  | 'avg_latency'
  | 'avg_ttft'
  | 'cost_per_1k'
  | 'cost_per_request'
  | 'error_rate'
  | 'fallback_rate'
  | 'retry_rate'
  | 'guardrail_rate'
  | 'cache_hit_rate'

export interface DataLensFilter {
  dimension: string
  operator:
    | 'eq'
    | 'neq'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'in'
    | 'not_in'
    | 'between'
    | 'is_null'
    | 'is_not_null'
  value?: string | number | Array<string | number>
}

export interface DataLensTimeRange {
  type: 'preset' | 'absolute'
  preset?: 'last_7d' | 'last_30d' | 'last_90d' | 'this_month' | 'last_month'
  start?: string
  end?: string
}

export interface DataLensQueryParams {
  dimensions?: DataLensDimensionKey[]
  metrics: DataLensMetricKey[]
  filters?: DataLensFilter[]
  time_range: DataLensTimeRange
  granularity?: 'hour' | 'day' | 'week' | 'month'
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  limit?: number
}

export interface DataLensColumn {
  key: string
  label: string
  type: string
}

export interface DataLensQueryMeta {
  query_time_ms?: number
  data_source?: string
  currency?: string
  last_aggregated_at?: string
  stale_warning?: boolean
}

export interface DataLensQueryResult {
  columns: DataLensColumn[]
  rows: Record<string, string | number>[]
  total: number
  meta?: DataLensQueryMeta
}

export interface DailyTrend {
  date: string
  count: number
  tokens: number
  cost: number
  // — extended fields (returned by backend, optional for backward compat) —
  input_tokens?: number
  output_tokens?: number
  reasoning_tokens?: number
  cache_read_tokens?: number
  cache_creation_tokens?: number
  cache_requests?: number
  cache_discount?: number
  fallback_count_daily?: number
  retry_count_daily?: number
  guardrail_count_daily?: number
  /** 当日 4xx/5xx 请求数(DailyStat.error_count_daily,每日错误率 = /count) */
  error_count_daily?: number
}

export interface ModelDistribution {
  model: string
  count: number
  tokens: number
  cost: number
}

export interface TeamStat {
  team_id: number
  team_name: string
  total_requests: number
  total_tokens: number
  total_cost: number
}

// /usage/templates: per-template usage aggregate (top 20 by requests)
export interface TemplateStat {
  template_id: number
  template_name: string
  total_requests: number
  total_tokens: number
  total_cost: number
}

// /routing/stats: one provider's configured weight vs actual traffic for a model
export interface RoutingStatRow {
  provider_id: number
  provider_name: string
  config_weight: number
  config_weight_pct: number // 0-1
  requests: number
  actual_pct: number // 0-1
  deviation: number // actual_pct - config_weight_pct
  error_rate: number // 0-1
  avg_latency_ms: number
  tokens: number
  cost: number
}

export interface RoutingStats {
  model: string
  days: number
  total_requests: number
  providers: RoutingStatRow[]
}

export interface UsageQuery {
  model?: string
  provider_id?: number
  team_id?: number
  api_key_id?: number
  start_date?: string
  end_date?: string
  has_fallback?: boolean
  /** 仅看 prompt-cache 命中行（cache_read_tokens > 0） */
  has_cache_read?: boolean
  /** request_id 精确搜索(000124 索引) */
  request_id?: string
  session_id?: string
  status?: string
  page?: number
  page_size?: number
}

// System
export interface SystemInfo {
  db_status: string
  redis_status: string
  admin_username: string
  token_expiry: string
  version: string
}

// License
export interface LicenseStatus {
  tier: string
  edition: string
  is_valid: boolean
  fingerprint: string
  crypto_mode: string
  license_management: boolean
  license_id: string | null
  expires_at: string | null
  max_nodes: number | null
  // 验证与节点身份（较新后端返回；identity_error/verify_note 解释授权为何降级）
  verify_mode?: string
  verify_configured?: string
  identity_error?: string
  verify_note?: string
}

// System Settings
export interface ContentLogSetting {
  enabled: boolean
}

export interface SystemSettings {
  log_content: boolean
  debug_mode: boolean
  log_middleware_errors: Record<string, unknown> | null
  circuit_breaker_threshold: number
  circuit_breaker_duration: number
  retry_budget_per_second: number
  key_email_doc_url: string
}

// Usage Log
/** attempts 元素的 error_type 枚举 — 与顶层 UsageLog.error_type 分类体系不同，勿混用 */
export type UsageAttemptErrorType =
  | 'rate_limit'
  | 'auth'
  | 'not_found'
  | 'bad_request'
  | 'server'
  | 'network'
  | 'timeout'
  | 'quota'

/** fallback 尝试时间线元素（GET /usage/:id 详情专属，attempts 数组成员） */
export interface UsageAttempt {
  provider: string
  model: string
  error_type?: UsageAttemptErrorType
  /** 0/缺省 = 无上游响应（网络/超时/取消） */
  upstream_status?: number
  latency_ms: number
  success: boolean
  /** 持续性 provider 错误（熔断判定输入） */
  persistent?: boolean
}

export interface UsageLog {
  id: number
  request_id: string
  api_key_id?: number | null
  provider_id?: number | null
  // 服务端批量解析的显示名(e9040d2):优先于原始 ID 展示
  api_key_name?: string
  api_key_prefix?: string
  team_name?: string
  provider_name?: string
  provider_account_name?: string
  route_type: string
  model_requested: string
  model_used: string
  input_tokens: number
  output_tokens: number
  cost: number
  latency_ms: number
  first_token_ms?: number | null
  status_code: number
  error_type?: string
  currency: string
  team_id?: number | null
  fallback_count: number
  retry_count: number
  /** 计划溢出的 originating pool(000125;NULL = 旧行,按模型归属) */
  plan_overflow_from_provider_id?: number | null
  guardrail_triggered: boolean
  guardrail_rule?: string
  /** 部分覆盖标志：内容超过大小上限被截断后检查，并非干净通过。 */
  guardrail_truncated?: boolean
  cache_hit: boolean
  /** Anthropic prompt-cache 命中读入的 token（后端 usage_logs.cache_read_tokens） */
  cache_read_tokens?: number
  /** Anthropic prompt-cache 写入 token（1.25× 输入价计费、已折入成本，单列作可观测） */
  cache_creation_tokens?: number
  /** 其中 1 小时 TTL 的写入部分（ephemeral_1h，2× 输入价计价） */
  cache_creation_1h_tokens?: number
  /** 上游引擎级缓存写入(如 vLLM prefix-cache KV 复用),区别于请求级 prompt-cache */
  engine_cache_created_tokens?: number
  /** 治理归因维度(overlay 治理主数据写入;社区版恒为 null) */
  user_id?: number | null
  project_id?: number | null
  application_id?: number | null
  cost_center_id?: number | null
  /** 缓存计价相对线性价的折扣额（cache pricing 乘数作用的结果） */
  cache_discount?: number | null
  /** /v1/responses 直通请求的有效服务档位；空 = 默认档 / 非 responses 请求 */
  service_tier?: string
  /**
   * responses 请求的工具审计。完整版后端为对象 {requested, executed, cost}
   * （仅类型不落载荷，cost 为每工具计价）；社区版为字符串数组。两种形态都兼容。
   */
  tools_used?: string[] | ToolsUsedAudit | null
  agent_type?: string
  security_events?: Record<string, unknown>[]
  // 内容 — 仅 GET /usage/:id 详情返回（列表已移除）；null = 内容日志未开启
  user_message?: string | null
  model_response?: string | null
  // Token 分析（详情专属；null = 未分析，区别于 0）
  reasoning_tokens?: number | null
  system_tokens?: number | null
  history_tokens?: number | null
  question_tokens?: number | null
  tool_tokens?: number | null
  tool_output_tokens?: number | null
  context_window?: number | null
  // 基点（basis points），1bp = 0.01%
  context_utilization_bp?: number | null
  analysis_flags?: number | null
  context_snapshot?: Record<string, unknown> | null
  // 计费费用（详情专属）= 费用 × Key 单价倍率
  billable_cost?: number | null
  // 图片元数据（详情专属；image_count 为 null 表示非图片请求）
  image_count?: number | null
  image_size?: string | null
  image_quality?: string | null
  // 标识（详情专属；暂不展示）
  session_id?: string | null
  template_id?: number | null
  org_id?: number | null
  // 错误详情（详情专属；列表接口列白名单不含这些字段）
  /** 脱敏错误文本（≤1000 字符，org ID 已脱敏）；null = 成功 */
  error_message?: string | null
  /** 上游 HTTP 状态；null = 网关侧拒绝（校验/护栏/无上游响应的网络错误） */
  upstream_status?: number | null
  /** 上游 error.code（如 model_not_found，≤64 字符） */
  upstream_error_code?: string | null
  /** 失败阶段（request|resolve|translate|upstream|internal）；null = 成功或旧记录 */
  error_stage?: string | null
  /** 上游 error.type（如 invalid_request_error，≤64 字符） */
  upstream_error_type?: string | null
  /** 上游 error.param：被上游拒绝的请求字段名（如 max_tokens，≤128 字符） */
  upstream_error_param?: string | null
  /** fallback 尝试时间线；null = 干净的单次成功 */
  attempts?: UsageAttempt[] | null
  created_at: string
}

export * from './auth-module'
export * from './playground'
export * from './safety'
export * from './debug'
export * from './mcp'
export * from './onboarding'
export * from './prompt-template'
export * from './pat'
export * from './system-config'
export * from './readiness'
export * from './setup'
export * from './ssrf'
export * from './behavior'
export * from './prompt-security'
export * from './provider-account'
export * from './model-catalog'
