import { get, post, put, del } from './interceptor'
import { prioritizeAdapters } from '@/utils/adapter-order'
import type {
  Provider,
  ProviderCreateRequest,
  Adapter,
  ProviderCircuits,
  RemoteModelsResult,
  AccountInput,
  AccountPoolResponse,
  ProviderAccount,
  AccountBatchInput,
  AccountBatchResult,
  AccountTestResult,
  BatchSyncInput,
  BatchSyncResult,
  PlanPreset,
} from '@/types'

export interface TestResult {
  success: boolean
  error?: string
  latency_ms?: number
  model?: string
}

export const providerApi = {
  list: () => get<Provider[]>('/providers'),
  create: (data: ProviderCreateRequest) => post<Provider>('/providers', data),
  update: (id: number, data: Partial<ProviderCreateRequest>) =>
    put<Provider>(`/providers/${id}`, data),
  delete: (id: number) => del<void>(`/providers/${id}`),
  test: (id: number, model?: string) =>
    post<TestResult>(`/providers/${id}/test`, model ? { model } : undefined),

  // 活跃熔断快照（open/half_open；closed 是常态不返回）
  circuits: () => get<ProviderCircuits>('/providers/health'),
  // 管理员强制闭合电路（绕过冷却；下一次真实失败会立刻重新打开）
  resetCircuit: (provider: string, model: string) =>
    post<{ reset: boolean; provider: string; model: string }>('/providers/health/reset', {
      provider,
      model,
    }),

  // 保存态供应商的远端模型目录（服务端解析已存密钥；失败也返回 200）
  remoteModels: (id: number) => post<RemoteModelsResult>(`/providers/${id}/models/remote`),

  // ---- 计划池(plan-pool):供应商须开启 extra_config.plan_mode ----
  // 套餐预设目录(厂商/档位/配额模板/月费)
  planPresets: () => get<PlanPreset[]>('/providers/plan-presets'),

  // 账号列表 + 汇总 + plan_mode 状态(plan_mode 关闭时 409 plan_mode_disabled)
  accounts: (id: number) => get<AccountPoolResponse>(`/providers/${id}/accounts`),

  createAccount: (id: number, data: AccountInput) =>
    post<ProviderAccount>(`/providers/${id}/accounts`, data),

  // 批量导入:lines 每行 "name,key" 或 "key";结果含 skipped/errors 明细
  batchCreateAccounts: (id: number, data: AccountBatchInput) =>
    post<AccountBatchResult>(`/providers/${id}/accounts/batch`, data),

  // 更新:api_key 留空保留原密钥
  updateAccount: (id: number, accountId: number, data: AccountInput) =>
    put<ProviderAccount>(`/providers/${id}/accounts/${accountId}`, data),

  deleteAccount: (id: number, accountId: number) =>
    del<void>(`/providers/${id}/accounts/${accountId}`),

  // 单账号连通性测试(空 model → 该供应商第一个模型)
  testAccount: (id: number, accountId: number, model?: string) =>
    post<AccountTestResult>(
      `/providers/${id}/accounts/${accountId}/test`,
      model ? { model } : undefined,
    ),

  // 管理员重置冷却(下次真实失败会重新冷却)
  resetAccountCooldown: (id: number, accountId: number) =>
    post<{ cleared: boolean; account_id: number }>(
      `/providers/${id}/accounts/${accountId}/reset-cooldown`,
    ),

  // 从账号池批量同步/更新模型映射(支持通配符,需 wildcard 权限)
  batchSyncModels: (id: number, data: BatchSyncInput) =>
    post<BatchSyncResult>(`/providers/${id}/models/batch-sync`, data),
  adapters: async () => {
    const res = await get<Record<string, unknown>[]>('/adapters')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const adapters = (res.data ?? []).map((item: any) => ({
      type: item.type as string,
      display_name: (item.meta?.display_name as string) ?? (item.type as string),
      description: (item.meta?.description as string) ?? '',
      needs_base_url: (item.meta?.needs_base_url as boolean) ?? true,
      needs_api_key: (item.meta?.needs_api_key as boolean) ?? true,
      base_url_default: (item.meta?.base_url_default as string) ?? '',
      protocol_base_urls: (item.meta?.protocol_base_urls as Record<string, string>) ?? {},
      capabilities: (item.meta?.capabilities as string[]) ?? [],
      extra_fields: (item.meta?.extra_fields as Adapter['extra_fields']) ?? [],
      minimum_tier: (item.meta?.minimum_tier as string) ?? '',
    }))
    // 所有适配器下拉（添加供应商、向导、错误规则）共用这份顺序：最常用的两个在前
    return { ...res, data: prioritizeAdapters(adapters) }
  },
}
