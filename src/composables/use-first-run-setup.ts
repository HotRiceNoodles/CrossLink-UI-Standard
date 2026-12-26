import { computed, ref, readonly, shallowRef } from 'vue'
import { systemConfigApi } from '@/api/system-config'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import { usePlatformCurrency } from '@/composables/use-platform-currency'
import { isOnboardingBlocked } from '@/composables/use-onboarding-wizard'
import { useUserStore } from '@/store'
import { isCurrencyCode } from '@/utils/currency'
import type { ReadinessReport, SystemConfigResponse } from '@/types'

/**
 * 首装向导的状态与写入。
 *
 * 向导分两类配置：一次写入、之后不再修改的（结算币种、统计时区），和可随时增改的
 * （供应商、模型、密钥等）。前两类必须在这里的「基础设定」里明确选定。
 *
 * 后端没有专门的接口，全部复用现有的：
 * - 是否已锁定币种：`GET /system/config` 里币种行的来源是数据库
 * - 是否已配置时区：`GET /system/readiness` 的 timezone_configured 检查
 * - 写币种：`PUT /system/config`（首次写入，之后后端拒绝改成别的值）
 * - 写时区：`POST /system/setup/apply`
 */

export const SETUP_REOPEN_EVENT = 'reopen-system-setup'
// 关闭向导后记在本地：一次硬刷新不要在同一会话里反复弹
export const SETUP_DISMISSED_KEY = 'system_setup_dismissed'

/** unknown = 还不知道（没加载、或读取失败），不显示任何提示 */
export type ItemState = 'unknown' | 'unset' | 'done'
export type BasicItem = 'currency' | 'timezone'

export interface BasicsState {
  currency: ItemState
  timezone: ItemState
  /** 已锁定的币种代码（如 EUR）与已配置的时区名（如 Asia/Shanghai），用于只读展示 */
  currencyCode: string
  timezoneName: string
}

const TIMEZONE_CHECK_ID = 'timezone_configured'
const TIMEZONE_UNSET_DETAIL = 'doctor.check.timezone.unset'

type ConfigSettings = SystemConfigResponse['settings']
type ConfigMeta = SystemConfigResponse['meta']

/** 币种行来自数据库且合法 = 已锁定；只有默认值 = 未设置；其余情况不下结论。 */
export function currencyStateFromConfig(settings: ConfigSettings, meta: ConfigMeta): ItemState {
  const source = meta?.billing_currency?.source
  if (source === 'db') {
    return isCurrencyCode(String(settings?.billing_currency ?? '')) ? 'done' : 'unknown'
  }
  // db-error：行存在但内容非法，界面改不了它
  return source === 'default' ? 'unset' : 'unknown'
}

/** 从配置体检报告推断统计时区的状态。 */
export function timezoneStateFromReport(report: ReadinessReport | null | undefined): ItemState {
  const check = report?.checks.find((c) => c.id === TIMEZONE_CHECK_ID)
  if (!check) return 'unknown'
  // 与配置文件不一致（mismatch）也算已配置，那是另一类问题
  return check.detail_key === TIMEZONE_UNSET_DETAIL ? 'unset' : 'done'
}

function errorCode(err: unknown): string | undefined {
  return (err as { response?: { data?: { error_code?: string } } })?.response?.data?.error_code
}

function applyCurrency(config: SystemConfigResponse): void {
  basics.value.currency = currencyStateFromConfig(config.settings, config.meta)
  basics.value.currencyCode =
    basics.value.currency === 'done' ? String(config.settings.billing_currency) : ''
}

function applyTimezone(report: ReadinessReport): void {
  basics.value.timezone = timezoneStateFromReport(report)
  const params = report?.checks.find((c) => c.id === TIMEZONE_CHECK_ID)?.detail_params
  // 已配好的时区名：ok 分支给 timezone；与配置文件不一致（mismatch）时也给的是
  // 数据库里锁定的那个，叫 db_timezone。两者都算“已锁定”，提示里都要显示得出名字。
  const name = params?.timezone ?? params?.db_timezone
  basics.value.timezoneName = basics.value.timezone === 'done' && name ? String(name) : ''
}

// 模块级共享：向导、提醒条读同一份，并发加载只发一次请求
const basics = ref<BasicsState>({
  currency: 'unknown',
  timezone: 'unknown',
  currencyCode: '',
  timezoneName: '',
})
// 最近一次拿到的配置体检报告：完成页的「接下来可以配置」清单用它显示各项状态。
// 对外用 computed 暴露：readonly(ref) 会把值深只读化，就不再是能传给子组件 prop 的原类型。
const readinessReport = shallowRef<ReadinessReport | null>(null)
let pending: Promise<void> | null = null

export function useFirstRunSetup() {
  const userStore = useUserStore()

  function loadFirstRunState(): Promise<void> {
    if (!pending) {
      const currency = systemConfigApi
        .get()
        .then((res) => {
          applyCurrency(res.data)
        })
        .catch(() => {
          basics.value.currency = 'unknown'
        })
      const timezone = readinessApi
        .get()
        .then((res) => {
          readinessReport.value = res.data
          applyTimezone(res.data)
        })
        .catch(() => {
          readinessReport.value = null
          basics.value.timezone = 'unknown'
        })
      pending = Promise.allSettled([currency, timezone])
        .then(
          () => undefined,
          () => undefined,
        )
        .finally(() => {
          pending = null
        })
    }
    return pending
  }

  /** 重新读取币种状态，返回当前已锁定的代码（未锁定时为空串）。 */
  async function reloadCurrency(): Promise<string> {
    try {
      const res = await systemConfigApi.get()
      applyCurrency(res.data)
      return basics.value.currencyCode
    } catch {
      return ''
    }
  }

  /** 重新读取统计时区状态，返回当前已锁定的时区名（未锁定时为空串）。
   *  后端 409 响应的 error 里带的是句子，时区名走 readiness 报告拿。 */
  async function reloadTimezone(): Promise<string> {
    try {
      const res = await readinessApi.get()
      applyTimezone(res.data)
      return basics.value.timezoneName
    } catch {
      return ''
    }
  }

  const missingBasics = computed<BasicItem[]>(() => {
    const missing: BasicItem[] = []
    if (basics.value.currency === 'unset') missing.push('currency')
    if (basics.value.timezone === 'unset') missing.push('timezone')
    return missing
  })

  /**
   * 两项都已确认配好。不能只看 missingBasics 是否为空：状态读取失败时它是空的，
   * 但那时并不知道到底配没配，不能据此放行。
   */
  const basicsSettled = computed(
    () => basics.value.currency === 'done' && basics.value.timezone === 'done',
  )

  /**
   * 保存基础设定。只提交还没配置的那一项，两项互不影响：
   * 一项失败时另一项照常保存，调用方重试时只补没保存的。
   */
  async function saveBasics(input: { currency?: string; timezone?: string }): Promise<SaveResult> {
    const result: SaveResult = {}
    const errors: unknown[] = []
    let saved = false

    const saveCurrency = async () => {
      const code = (input.currency ?? '').trim().toUpperCase()
      if (basics.value.currency !== 'unset' || !code) return
      try {
        await systemConfigApi.update({ billing_currency: code })
        basics.value.currency = 'done'
        basics.value.currencyCode = code
        saved = true
        // 价格符号等跟着币种走，让共享的币种缓存重新读取
        usePlatformCurrency().loadPlatformCurrency()
      } catch (err) {
        // 别人抢先锁定了：如实展示已锁定的值，而不是报一个看不懂的错误
        if (errorCode(err) === 'billing_currency_locked') {
          const taken = await reloadCurrency()
          if (basics.value.currency === 'done') {
            result.currencyTakenOver = taken
            return
          }
        }
        errors.push(err)
      }
    }

    const saveTimezone = async () => {
      const zone = (input.timezone ?? '').trim()
      if (basics.value.timezone !== 'unset' || !zone) return
      try {
        await setupApi.apply({
          timezone: zone,
          base_url: '',
          generate_encryption_key: false,
          status: 'done',
        })
        basics.value.timezone = 'done'
        basics.value.timezoneName = zone
        saved = true
        // 这个接口会把后端的向导状态记为已完成，前端同步，避免布局再次自动弹出
        userStore.setSetupNeeded(false)
      } catch (err) {
        // 别人抢先锁定了（或向导重试时选了不同的时区）：如实展示已锁定的值。
        // 同一个时区重试后端会直接放行，走到这里说明选的确实不一样。
        if (errorCode(err) === 'timezone_locked') {
          const taken = await reloadTimezone()
          if (basics.value.timezone === 'done') {
            result.timezoneTakenOver = taken
            return
          }
        }
        errors.push(err)
      }
    }

    await Promise.allSettled([saveCurrency(), saveTimezone()])
    if (saved) clearDismissed()
    if (errors.length) throw errors[0]
    return result
  }

  const canOnboardProviders = computed(
    () => userStore.hasPermission('provider:create') && !isOnboardingBlocked(userStore),
  )

  return {
    basics: readonly(basics),
    readinessReport: computed(() => readinessReport.value),
    missingBasics,
    basicsSettled,
    loadFirstRunState,
    saveBasics,
    canOnboardProviders,
    isDismissed,
    markDismissed,
    clearDismissed,
  }
}

export interface SaveResult {
  /** 选的币种没写进去，因为别人已经锁定成了这个值 */
  currencyTakenOver?: string
  /** 选的时区没写进去，因为首次设置时已经锁定了这个值 */
  timezoneTakenOver?: string
}

function isDismissed(): boolean {
  return localStorage.getItem(SETUP_DISMISSED_KEY) === '1'
}

function markDismissed() {
  localStorage.setItem(SETUP_DISMISSED_KEY, '1')
}

function clearDismissed() {
  localStorage.removeItem(SETUP_DISMISSED_KEY)
}
