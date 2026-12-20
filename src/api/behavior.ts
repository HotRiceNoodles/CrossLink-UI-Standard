import request, { get, post } from './interceptor'
import type {
  BehaviorAnomaly,
  BehaviorAnomalyQuery,
  BehaviorCoverageRow,
  BehaviorDecideResult,
  BehaviorFingerprint,
  BehaviorPagedResponse,
  BehaviorStatus,
} from '@/types'

/**
 * 列表接口的分页字段（total/page/page_size）放在 data 旁边而不是 ApiResponse.pagination，
 * 所以不能套 get<T> 的信封类型——按后端实际返回形状直接读（同 system.ts 里 request.get<T> 的用法）。
 */
async function getPaged<T>(
  url: string,
  params?: Record<string, unknown>,
): Promise<BehaviorPagedResponse<T>> {
  const res = await request.get<BehaviorPagedResponse<T>>(url, { params })
  return res.data
}

/**
 * 行为基线防护台账（Pro：behavior:view 查看 / behavior:manage 裁决）。
 * observe-only：confirm/dismiss/approve/retire 都不触发任何处置动作。
 */
export const behaviorApi = {
  status: () => get<BehaviorStatus>('/behavior/status'),

  anomalies: (params?: BehaviorAnomalyQuery) =>
    getPaged<BehaviorAnomaly>('/behavior/anomalies', {
      ...params,
    } as Record<string, unknown>),

  anomaly: (id: number) => get<BehaviorAnomaly>(`/behavior/anomalies/${id}`),

  /** 判定为真异常（终态；反馈写入 tolerance，confirmed 额外产出指纹候选） */
  confirm: (id: number) => post<BehaviorDecideResult>(`/behavior/anomalies/${id}/confirm`),
  /** 判定为误报（终态） */
  dismiss: (id: number) => post<BehaviorDecideResult>(`/behavior/anomalies/${id}/dismiss`),

  fingerprints: (params?: { status?: string; page?: number; page_size?: number }) =>
    getPaged<BehaviorFingerprint>('/behavior/fingerprints', {
      ...params,
    } as Record<string, unknown>),

  /** 记为已知异常模式（不自动生效） */
  approveFingerprint: (id: number) =>
    post<{ id: number; status: string }>(`/behavior/fingerprints/${id}/approve`),
  /** 误报模式退役 */
  retireFingerprint: (id: number) =>
    post<{ id: number; status: string }>(`/behavior/fingerprints/${id}/retire`),

  coverage: () => get<BehaviorCoverageRow[]>('/behavior/coverage'),
}
