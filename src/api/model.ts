import { get, post, put, del } from './interceptor'
import type {
  ProviderModel,
  ModelCreateRequest,
  ModelCatalogItem,
  ModelCatalogListResponse,
  ModelCatalogInput,
} from '@/types'

export const modelApi = {
  list: () => get<ProviderModel[]>('/models'),
  create: (data: ModelCreateRequest) => post<ProviderModel>('/models', data),
  update: (id: number, data: Partial<ModelCreateRequest>) =>
    put<ProviderModel>(`/models/${id}`, data),
  delete: (id: number) => del<void>(`/models/${id}`),
}

// ---- 模型目录(model-catalog):按模型名的平台/组织目录描述层 ----
export const modelCatalogApi = {
  // q=名称/显示名包含、lifecycle=beta|ga|deprecated、status=enabled|disabled
  list: (params?: { q?: string; lifecycle?: string; status?: string }) =>
    get<ModelCatalogListResponse>('/model-catalog', {
      ...params,
    } as Record<string, unknown>),

  /** 按(模型名)upsert 目录条目;org 条目覆盖平台条目 */
  update: (name: string, data: ModelCatalogInput) =>
    put<ModelCatalogItem>(`/model-catalog/${name}`, data),

  /** 删除自己的条目:组织的删后透出平台条目,平台管理员删则透出默认 */
  remove: (name: string) => del<void>(`/model-catalog/${name}`),
}
