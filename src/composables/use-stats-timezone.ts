import { readonly, ref } from 'vue'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import type { ReadinessReport } from '@/types'

/**
 * 统计时区是否已配置，以及配置它的入口。
 *
 * 后端没有专门的时区接口：是否已配置看配置体检报告的 `timezone_configured`
 * 一项，写入复用首装向导的 apply 接口（需要 system:update 权限）。
 * 首装向导结束后界面上原本没有这个入口——跳过向导、或在向导里清空了时区的
 * 部署，统计的日期就一直按服务器进程的时区划分。
 */

export type TimezoneSetupState = 'unknown' | 'unset' | 'configured'

const TIMEZONE_CHECK_ID = 'timezone_configured'
const TIMEZONE_UNSET_DETAIL = 'doctor.check.timezone.unset'

// 模块级共享：仪表盘的提示条和弹窗读同一份，并发加载只发一次请求
const timezoneState = ref<TimezoneSetupState>('unknown')
let pending: Promise<void> | null = null

/** 从配置体检报告推断统计时区的状态。报告缺失或没有这一项时是 unknown。 */
export function timezoneStateFromReport(
  report: ReadinessReport | null | undefined,
): TimezoneSetupState {
  const check = report?.checks.find((c) => c.id === TIMEZONE_CHECK_ID)
  if (!check) return 'unknown'
  // 与配置文件不一致（mismatch）也算已配置，那是另一类问题
  return check.detail_key === TIMEZONE_UNSET_DETAIL ? 'unset' : 'configured'
}

export function useStatsTimezone() {
  function loadTimezoneState(): Promise<void> {
    if (!pending) {
      pending = readinessApi
        .get()
        .then((res) => {
          timezoneState.value = timezoneStateFromReport(res.data)
        })
        .catch(() => {
          // 拿不到报告就不下结论：unknown 不显示提示
          timezoneState.value = 'unknown'
        })
        .finally(() => {
          pending = null
        })
    }
    return pending
  }

  /**
   * 只写时区：基础 URL 留空表示保持不变，不生成密钥。
   * 注意后端会顺带把向导状态记为 done、刷新完成时间。
   */
  async function saveTimezone(zone: string): Promise<void> {
    await setupApi.apply({
      timezone: zone,
      base_url: '',
      generate_encryption_key: false,
      status: 'done',
    })
    timezoneState.value = 'configured'
  }

  return { timezoneState: readonly(timezoneState), loadTimezoneState, saveTimezone }
}
