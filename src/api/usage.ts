import request, { get } from './interceptor'
import type {
  UsageStats,
  DailyTrend,
  ModelDistribution,
  TeamStat,
  TemplateStat,
  RoutingStats,
  UsageQuery,
  UsageLog,
  KeyUsageSummary,
  PlanSummaryResponse,
  UsageSessionRow,
  UsageSessionsResponse,
  AttributionResponse,
  ReconciliationPreview,
} from '@/types'

/** 从 Content-Disposition 解析 filename，失败回退默认名。 */
function parseFilename(disposition: unknown, fallback: string): string {
  const m = typeof disposition === 'string' ? disposition.match(/filename="?([^";]+)"?/) : null
  return m ? m[1] : fallback
}

export const usageApi = {
  // GET /keys/usage-summary — per-key day/week/month 聚合（key 列表预算进度列）
  keyUsageSummary: () => get<KeyUsageSummary[]>('/keys/usage-summary'),

  // 归因聚合:按 项目/应用/成本中心/用户 维度的用量与成本(usage:stats)
  attribution: (params: {
    by: 'project' | 'application' | 'cost_center' | 'user'
    days?: number
    limit?: number
    page?: number
  }) =>
    get<AttributionResponse['data']>('/usage/attribution', {
      ...params,
    } as Record<string, unknown>) as Promise<AttributionResponse>,

  // 会话聚合:服务端按 session_id 分组(分页/排序;支持用量页全部过滤参数)
  sessions: (params?: UsageQuery & { sort?: string }) =>
    get<UsageSessionRow[]>('/usage/sessions', {
      ...params,
    } as Record<string, unknown>) as Promise<UsageSessionsResponse>,

  // 对账预览:结构化 JSON(不写导出审计;管理员见双口径,团队范围仅计费口径)
  reconciliationPreview: (params?: {
    days?: number
    start_date?: string
    end_date?: string
    key_id?: number
  }) =>
    get<ReconciliationPreview>('/usage/reconciliation', {
      ...params,
    } as Record<string, unknown>),

  // 套餐执行报表:按供应商的 in-plan/溢出/亲和/prompt-cache 视角(排除 test 流量)
  planSummary: (params?: { provider_id?: number; start_date?: string; end_date?: string }) =>
    get<PlanSummaryResponse>('/usage/plan-summary', {
      ...params,
    } as Record<string, unknown>),
  stats: (params?: UsageQuery) =>
    get<UsageStats>('/usage/stats', params as Record<string, unknown>),
  daily: (params?: UsageQuery & { days?: number }) =>
    get<DailyTrend[]>('/usage/daily', params as Record<string, unknown>),
  // limit=100(后端上限):分布表「占比」以展示行合计为分母,拉满条数可让
  // 分母逼近全量;后端默认仅 Top-10 时占比会虚高
  models: (params?: UsageQuery & { days?: number; limit?: number }) =>
    get<ModelDistribution[]>('/usage/models', params as Record<string, unknown>),
  teamStats: (params?: UsageQuery & { days?: number; limit?: number }) =>
    get<TeamStat[]>('/usage/team-stats', params as Record<string, unknown>),
  templateStats: (params?: UsageQuery & { days?: number }) =>
    get<TemplateStat[]>('/usage/templates', params as Record<string, unknown>),
  // 注意：/routing/stats 是 admin 端点里唯一未用 {data:...} 包装的，
  // body 本身即 RoutingStats。get<T> 在运行时返回 body，故这里按解包后的形状暴露。
  routingStats: (params: { model: string; days?: number }): Promise<RoutingStats> =>
    get<RoutingStats>(
      '/routing/stats',
      params as Record<string, unknown>,
    ) as unknown as Promise<RoutingStats>,
  requestLogs: (params?: UsageQuery) =>
    get<UsageLog[]>('/usage', params as Record<string, unknown>),
  /**
   * 单条请求日志详情（含 user_message/model_response 与 token 分析、
   * 计费、图片等详情专属字段；列表接口已不再返回内容字段）。
   * 404 body: { error, error_code: 'not_found' } — 调用方据 status/error_code 区分。
   */
  requestLogDetail: (id: number) => get<UsageLog>(`/usage/${id}`),
  /**
   * 对账 CSV 导出（按 Key × 模型聚合）。响应是文件流，必须走原始 axios
   * 实例（JWT 注入）+ responseType blob；后端出错时返回的 JSON 错误体
   * 也会被包成 blob，由调用方检测 blob.type 后提示。
   */
  exportReconciliation: async (params: { days?: number; key_id?: number }) => {
    const res = await request.get('/usage/reconciliation/export', {
      params,
      responseType: 'blob',
    })
    const blob = res.data as Blob
    if (blob.type.includes('json')) {
      // 错误响应（非 2xx 由拦截器 reject，此分支兜底 200 但内容为 JSON 的场景）
      const text = await blob.text()
      let msg = ''
      try {
        msg = JSON.parse(text)?.error || ''
      } catch {
        // 非 JSON 内容，保持默认空串
      }
      throw new Error(msg || 'export failed')
    }
    const fallback = `reconciliation-${new Date().toISOString().slice(0, 10)}.csv`
    const filename = parseFilename(res.headers?.['content-disposition'], fallback)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  },
}
