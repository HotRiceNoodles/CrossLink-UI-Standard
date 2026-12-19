// 模型目录(GET/PUT/DELETE /model-catalog)— 后端 internal/admin/model_catalog.go
// 平台/组织对「模型名」的目录描述层,叠加在 provider_models 映射之上;
// org 条目覆盖平台条目,Delete 移除自己的条目(平台描述重新透出)。

export type CatalogLifecycle = 'beta' | 'ga' | 'deprecated'
export type CatalogSource = 'none' | 'org' | 'platform'
export type CatalogStatus = 'enabled' | 'disabled'

export interface CatalogProviderRef {
  id: number
  name: string
  enabled: boolean
}

export interface ModelCatalogItem {
  model_name: string
  display_name: string
  model_version: string
  description: string
  lifecycle: CatalogLifecycle | string
  /** 弃用日期(YYYY-MM-DD);仅 deprecated 生命周期有值 */
  deprecated_at?: string | null
  tags: string[]
  /** 路由状态派生自映射:enabled = 有启用中的映射 */
  status: CatalogStatus | string
  modality?: string
  mapping_count: number
  enabled_count: number
  providers: CatalogProviderRef[]
  /** none = 无目录条目(仅映射事实);org = 本组织覆盖;platform = 平台条目 */
  source: CatalogSource | string
  updated_by: number
  updated_at?: string | null
}

export interface ModelCatalogListResponse {
  items: ModelCatalogItem[]
  total: number
}

// PUT /model-catalog/:name — 输入即目录条目字段(空 lifecycle = ga;
// deprecated 无日期取当天,其它生命周期丢弃日期)
export interface ModelCatalogInput {
  display_name: string
  model_version: string
  description: string
  lifecycle: string
  deprecated_at: string
  tags: string[]
}
