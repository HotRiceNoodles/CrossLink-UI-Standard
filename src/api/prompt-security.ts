import request, { get, post, del } from './interceptor'
import type {
  ProfileBindingRequest,
  ProfileContent,
  PromptSecurityKeyRow,
  ReviewCatalogEntry,
  ReviewHealth,
  ReviewService,
  SecurityProfile,
  SecurityProfileRow,
  SecurityProfileVersion,
} from '@/types'

/**
 * 应用安全档案与审核服务(/prompt-security/*)。
 * 整组端点强制组织上下文——未选择组织时后端直接 403。
 * 权限:读 guardrail:list,写 guardrail:update;绑定额外要求 key:update。
 */
export const promptSecurityApi = {
  // ---- 安全档案 ----
  profiles: () => get<SecurityProfileRow[]>('/prompt-security/profiles'),

  createProfile: (data: ProfileContent) => post<SecurityProfile>('/prompt-security/profiles', data),

  /** 乐观锁保存:revision 不匹配返回 409「版本已变化」;成功响应为扁平 {revision} */
  updateProfile: (id: number, data: ProfileContent, revision: number) =>
    request
      .put<{ revision: number }>(`/prompt-security/profiles/${id}`, { ...data, revision })
      .then((res) => res.data),

  /** 发布:revision+1 落版本快照;之后才可绑定到 Key */
  publishProfile: (id: number, revision: number) =>
    post<SecurityProfileVersion>(`/prompt-security/profiles/${id}/publish`, { revision }),

  profileVersions: (id: number) =>
    get<SecurityProfileVersion[]>(`/prompt-security/profiles/${id}/versions`),

  /** 仅允许删除无绑定的档案(有绑定时 409,需先在密钥侧解绑) */
  deleteProfile: (id: number) => del<void>(`/prompt-security/profiles/${id}`),

  // ---- Key 绑定 ----
  keys: () => get<PromptSecurityKeyRow[]>('/prompt-security/keys'),

  /** 批量绑定;profile_id=0 表示解绑所选 key */
  bind: (data: ProfileBindingRequest) =>
    request.put('/prompt-security/bindings', data).then(() => undefined),

  // ---- 审核服务 ----
  reviewServices: () => get<ReviewService[]>('/prompt-security/review-services'),

  catalog: () => get<ReviewCatalogEntry[]>('/prompt-security/catalog'),

  connectReview: (data: {
    name: string
    kind: string
    provider_model_id?: number
    endpoint?: string
    token?: string
    model_version?: string
    threshold?: number
    timeout_ms?: number
  }) => post<ReviewService>('/prompt-security/review-services', data),

  reviewHealth: (id: number) => get<ReviewHealth>(`/prompt-security/review-services/${id}/health`),
}
