// Prompt-security(应用安全档案 + 审核服务)— 后端 internal/admin/security_profile.go / model_review.go
// 注意:整组端点强制组织上下文(未选组织 403)。

// 档案内容:只表达应用长期策略,不能作为当前用户授权
export interface ProfileContent {
  name: string
  purpose: string
  allowed_tasks?: string
  forbidden?: string
  data_boundary?: string
}

export interface SecurityProfile extends ProfileContent {
  id: number
  org_id: number
  /** 草稿乐观锁版本;保存/发布冲突返回 409 */
  revision: number
  /** 已发布次数;0 = 纯草稿(不可绑定) */
  published: number
}

// GET /prompt-security/profiles 行:档案 + 绑定计数 + 最新版本时间(字符串下发)
export interface SecurityProfileRow extends SecurityProfile {
  bound_key_count: number
  updated_at?: string | null
}

export interface SecurityProfileVersion extends ProfileContent {
  profile_id: number
  version: number
  actor: string
  created_at: string
}

// 模型审核服务(为 prompt_injection 复合规则提供模型判据)
export type ReviewServiceKind = 'local' | 'remote'

export interface ReviewService {
  id: number
  name: string
  kind: string
  /** kind=local 时指向网关内模型映射 */
  provider_model_id: number
  /** kind=remote 时的外部端点 */
  endpoint: string
  model_version: string
  threshold: number
  timeout_ms: number
}

// GET /prompt-security/catalog — 可接入为审核服务的模型(openai_compatible)
export interface ReviewCatalogEntry {
  id: number
  provider: string
  model: string
}

export interface ReviewHealth {
  status: 'configured' | 'ok' | 'unavailable' | 'version_mismatch'
  model_version?: string
  max_length?: number
}

// GET /prompt-security/keys — 可管理 key + 当前绑定
export interface PromptSecurityKeyRow {
  id: number
  name: string
  key_prefix: string
  profile_id: number | null
}

// PUT /prompt-security/bindings — profile_id 0 = 解绑;只能绑已发布档案
export interface ProfileBindingRequest {
  profile_id: number
  api_key_ids: number[]
}
