import { usageApi } from '@/api/usage'
import { providerApi } from '@/api/provider'
import dayjs from 'dayjs'
import type {
  UsageStats,
  DailyTrend,
  ModelDistribution,
  TeamStat,
  Provider,
  ProviderCircuits,
} from '@/types'

/**
 * 大屏数据源注册表 —— 全部复用现有 /admin/api 接口,后端零改动。
 *
 * everyNTicks:统一 15s 时钟下该源的刷新倍频。
 *   1 = 每轮(15s,状态类);20 = 5 分钟(趋势类,天级数据没有更快的意义)。
 */
export type SourceKey = 'stats1d' | 'daily30' | 'models1d' | 'team1d' | 'providers' | 'circuits'

export interface SourceDef<T> {
  fetcher: () => Promise<T>
  everyNTicks: number
}

export const SOURCES: Record<SourceKey, SourceDef<unknown>> = {
  // 今日 KPI + SLA 指标(请求数/Token/成本/错误率/延迟/TTFT/缓存/活跃 Key)
  // /usage/stats 以 start_date 圈定窗口;今日 = 当地日期(后端按当地午夜切日)
  stats1d: {
    fetcher: () => usageApi.stats({ start_date: dayjs().format('YYYY-MM-DD') }) as Promise<unknown>,
    everyNTicks: 1,
  },
  // 近 30 天趋势(请求/Token/成本,天级)
  daily30: {
    fetcher: () => usageApi.daily({ days: 30 }) as Promise<unknown>,
    everyNTicks: 20,
  },
  // 今日模型分布(调用量/Token/成本)
  models1d: {
    fetcher: () => usageApi.models({ days: 1 }) as Promise<unknown>,
    everyNTicks: 1,
  },
  // 今日团队用量 Top
  team1d: {
    fetcher: () => usageApi.teamStats({ days: 1 }) as Promise<unknown>,
    everyNTicks: 20,
  },
  // 供应商目录(名称/启停)
  providers: {
    fetcher: () => providerApi.list() as Promise<unknown>,
    everyNTicks: 4,
  },
  // 活跃熔断快照(open/half_open);closed 是常态不返回
  circuits: {
    fetcher: () => providerApi.circuits() as Promise<unknown>,
    everyNTicks: 1,
  },
}

// 类型收敛助手:仓库里的 unknown 在组件侧收敛成具体类型
export function asStats(v: unknown): UsageStats | undefined {
  return v as UsageStats | undefined
}
export function asDaily(v: unknown): DailyTrend[] | undefined {
  return v as DailyTrend[] | undefined
}
export function asModels(v: unknown): ModelDistribution[] | undefined {
  return v as ModelDistribution[] | undefined
}
export function asTeams(v: unknown): TeamStat[] | undefined {
  return v as TeamStat[] | undefined
}
export function asProviders(v: unknown): Provider[] | undefined {
  return v as Provider[] | undefined
}
export function asCircuits(v: unknown): ProviderCircuits | undefined {
  return v as ProviderCircuits | undefined
}
