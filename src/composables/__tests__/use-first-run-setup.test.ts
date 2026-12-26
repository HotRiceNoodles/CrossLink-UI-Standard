import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { systemConfigApi } from '@/api/system-config'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import { useUserStore } from '@/store'
import type {
  ConfigSource,
  ReadinessCheck,
  ReadinessReport,
  SystemConfigUpdateResponse,
} from '@/types'

// 首装向导第一步的「不可修改设定」：结算币种和统计时区。
// 是否已配置由前端从现有接口推断（后端不改），写入复用设置接口和向导接口。

vi.mock('@/api/system-config', () => ({ systemConfigApi: { get: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))

const UNSET = 'doctor.check.timezone.unset'
const OK = 'doctor.check.timezone.ok'

const reportWith = (detailKey: string | null): ReadinessReport => ({
  generated_at: '',
  tier: 'pro',
  setup_needed: false,
  summary: { danger: 0, warn: 0, info: 0, ok: 0 },
  checks: detailKey
    ? [
        {
          id: 'timezone_configured',
          severity: 'info',
          title_key: 'doctor.check.timezone.title',
          detail_key: detailKey,
          ...(detailKey === OK ? { detail_params: { timezone: 'Asia/Tokyo' } } : {}),
        } as ReadinessCheck,
      ]
    : [],
})

/** @param source 币种行的来源；null = 接口没返回这一项 */
const configWith = (
  currency: string | undefined,
  source: ConfigSource | null,
): Awaited<ReturnType<typeof systemConfigApi.get>> => ({
  data: {
    settings: currency === undefined ? {} : { billing_currency: currency },
    meta:
      source === null
        ? {}
        : {
            billing_currency: {
              section: 'billing',
              source,
              restart_required: false,
              sensitive: false,
              type: 'string',
            },
          },
    loaded_at: '',
  },
})

const UPDATE_OK: SystemConfigUpdateResponse = {
  applied: ['billing_currency'],
  deleted: [],
  restart_required_applied: [],
}

const LOCKED = configWith('EUR', 'db')
const NO_CURRENCY = configWith('', 'default')

async function fresh() {
  vi.resetModules()
  setActivePinia(createPinia())
  return import('../use-first-run-setup')
}

describe('currencyStateFromConfig', () => {
  it('数据库里有合法的币种行 = 已锁定', async () => {
    const { currencyStateFromConfig } = await fresh()
    expect(currencyStateFromConfig(LOCKED.data.settings, LOCKED.data.meta)).toBe('done')
  })

  it('只有默认值、没有写入过 = 未设置', async () => {
    const { currencyStateFromConfig } = await fresh()
    expect(currencyStateFromConfig(NO_CURRENCY.data.settings, NO_CURRENCY.data.meta)).toBe('unset')
  })

  it('接口没返回这一项、或行内容非法 = 未知，不提示', async () => {
    const { currencyStateFromConfig } = await fresh()
    const none = configWith(undefined, null).data
    expect(currencyStateFromConfig(none.settings, none.meta)).toBe('unknown')
    const broken = configWith('', 'db-error').data
    expect(currencyStateFromConfig(broken.settings, broken.meta)).toBe('unknown')
  })
})

describe('timezoneStateFromReport', () => {
  it('体检报告说未配置时才是 unset', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith(UNSET))).toBe('unset')
  })

  it('已配置（无论是否与配置文件一致）都算 done', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith(OK))).toBe('done')
    expect(timezoneStateFromReport(reportWith('doctor.check.timezone.mismatch'))).toBe('done')
  })

  it('报告里没有这一项、或报告拿不到时是 unknown', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith(null))).toBe('unknown')
    expect(timezoneStateFromReport(null)).toBe('unknown')
  })
})

describe('useFirstRunSetup: 加载', () => {
  beforeEach(() => {
    vi.mocked(systemConfigApi.get).mockReset()
    vi.mocked(systemConfigApi.update).mockReset()
    vi.mocked(readinessApi.get).mockReset()
    vi.mocked(setupApi.apply).mockReset()
    localStorage.clear()
  })

  it('从两个接口分别读出币种和时区的状态', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(NO_CURRENCY)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    expect(s.basics.value).toMatchObject({ currency: 'unknown', timezone: 'unknown' })
    await s.loadFirstRunState()
    expect(s.basics.value).toMatchObject({ currency: 'unset', timezone: 'done' })
    expect(s.missingBasics.value).toEqual(['currency'])
    expect(s.basicsSettled.value).toBe(false)
  })

  it('两项都配好才算完成', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(LOCKED)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    await s.loadFirstRunState()
    expect(s.missingBasics.value).toEqual([])
    expect(s.basicsSettled.value).toBe(true)
  })

  it('已配置的项记下当前值，供界面只读展示', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(LOCKED)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    await s.loadFirstRunState()
    expect(s.basics.value).toMatchObject({ currencyCode: 'EUR', timezoneName: 'Asia/Tokyo' })
  })

  it('没配置的项没有当前值', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(NO_CURRENCY)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(UNSET) })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    await s.loadFirstRunState()
    expect(s.basics.value).toMatchObject({ currencyCode: '', timezoneName: '' })
  })

  it('一个接口失败只影响它那一项，另一项照常', async () => {
    vi.mocked(systemConfigApi.get).mockRejectedValue(new Error('network'))
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(UNSET) })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    await s.loadFirstRunState()
    expect(s.basics.value).toMatchObject({ currency: 'unknown', timezone: 'unset' })
    expect(s.missingBasics.value).toEqual(['timezone'])
    // 读取失败的那项不能当成已配好：整体不算完成
    expect(s.basicsSettled.value).toBe(false)
  })

  it('并发加载只各发一次请求', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(LOCKED)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const { useFirstRunSetup } = await fresh()
    useFirstRunSetup().loadFirstRunState()
    await useFirstRunSetup().loadFirstRunState()
    expect(systemConfigApi.get).toHaveBeenCalledTimes(1)
    expect(readinessApi.get).toHaveBeenCalledTimes(1)
  })
})

describe('useFirstRunSetup: 保存', () => {
  beforeEach(() => {
    vi.mocked(systemConfigApi.get).mockReset()
    vi.mocked(systemConfigApi.update).mockReset()
    vi.mocked(readinessApi.get).mockReset()
    vi.mocked(setupApi.apply).mockReset()
    localStorage.clear()
  })

  async function loaded(currency: 'unset' | 'done', timezone: 'unset' | 'done') {
    vi.mocked(systemConfigApi.get).mockResolvedValue(currency === 'done' ? LOCKED : NO_CURRENCY)
    vi.mocked(readinessApi.get).mockResolvedValue({
      data: reportWith(timezone === 'done' ? OK : UNSET),
    })
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    await s.loadFirstRunState()
    return s
  }

  it('两项都没配：币种走设置接口，时区走向导接口', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const s = await loaded('unset', 'unset')
    await s.saveBasics({ currency: 'usd', timezone: 'Asia/Tokyo' })

    expect(systemConfigApi.update).toHaveBeenCalledTimes(1)
    expect(systemConfigApi.update).toHaveBeenCalledWith({ billing_currency: 'USD' })
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    expect(setupApi.apply).toHaveBeenCalledWith({
      timezone: 'Asia/Tokyo',
      base_url: '',
      generate_encryption_key: false,
      status: 'done',
    })
    expect(s.basics.value).toMatchObject({ currency: 'done', timezone: 'done' })
  })

  it('已配好的那一项不重复提交', async () => {
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const onlyTimezone = await loaded('done', 'unset')
    await onlyTimezone.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })
    expect(systemConfigApi.update).not.toHaveBeenCalled()

    vi.mocked(systemConfigApi.get).mockResolvedValue(NO_CURRENCY)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    const onlyCurrency = await loaded('unset', 'done')
    await onlyCurrency.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
  })

  it('一项失败不影响另一项，重试只补没保存的', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockRejectedValueOnce(new Error('boom'))
    const s = await loaded('unset', 'unset')
    await expect(s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })).rejects.toThrow('boom')
    expect(s.basics.value).toMatchObject({ currency: 'done', timezone: 'unset' })

    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })
    expect(systemConfigApi.update).toHaveBeenCalledTimes(1)
    expect(setupApi.apply).toHaveBeenCalledTimes(2)
    expect(s.basicsSettled.value).toBe(true)
  })

  it('币种被别人抢先锁定：重新读取后如实返回已锁定的值，不算失败', async () => {
    vi.mocked(systemConfigApi.update).mockRejectedValue({
      response: { data: { error: 'locked', error_code: 'billing_currency_locked' } },
    })
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const s = await loaded('unset', 'unset')
    // 重新读取时会看到已锁定的币种
    vi.mocked(systemConfigApi.get).mockResolvedValue(LOCKED)
    const result = await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })

    expect(result).toEqual({ currencyTakenOver: 'EUR' })
    expect(s.basics.value).toMatchObject({ currency: 'done', timezone: 'done' })
  })

  it('币种写入被拒但读取后仍是未设置：如实抛出原始错误', async () => {
    vi.mocked(systemConfigApi.update).mockRejectedValue({
      response: { data: { error: 'locked', error_code: 'billing_currency_locked' } },
    })
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const s = await loaded('unset', 'unset')
    await expect(s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })).rejects.toThrow()
    expect(s.basics.value.currency).toBe('unset')
  })

  it('时区被别人抢先锁定：重新读取后如实返回已锁定的值，不算失败', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockRejectedValue({
      response: { data: { error: 'locked', error_code: 'timezone_locked' } },
    })
    const s = await loaded('unset', 'unset')
    // 重新读取时会看到已锁定的时区
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const result = await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })

    expect(result).toEqual({ timezoneTakenOver: 'Asia/Tokyo' })
    expect(s.basics.value).toMatchObject({ currency: 'done', timezone: 'done' })
  })

  it('已锁定的时区与配置文件不一致时，照样读得出锁定的时区名', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockRejectedValue({
      response: { data: { error: 'locked', error_code: 'timezone_locked' } },
    })
    const s = await loaded('unset', 'unset')
    // mismatch 分支不带 timezone，只带 db_timezone
    const base = reportWith('doctor.check.timezone.mismatch')
    const mismatch: ReadinessReport = {
      ...base,
      checks: [
        {
          ...(base.checks?.[0] as ReadinessCheck),
          detail_params: { db_timezone: 'Europe/Berlin', config_timezone: 'UTC' },
        } as ReadinessCheck,
      ],
    }
    vi.mocked(readinessApi.get).mockResolvedValue({ data: mismatch })
    const result = await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })

    expect(result).toEqual({ timezoneTakenOver: 'Europe/Berlin' })
    expect(s.basics.value.timezone).toBe('done')
  })

  it('时区写入被拒但读取后仍是未设置：如实抛出原始错误', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockRejectedValue({
      response: { data: { error: 'locked', error_code: 'timezone_locked' } },
    })
    const s = await loaded('unset', 'unset')
    await expect(s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })).rejects.toThrow()
    expect(s.basics.value.timezone).toBe('unset')
  })

  it('时区保存后把前端的 setup_needed 置为否，避免向导再次自动弹出', async () => {
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const s = await loaded('unset', 'unset')
    // loaded() 会换一个新的 pinia：仓库要在它之后取，才是状态模块用的那个
    const store = useUserStore()
    store.setSetupNeeded(true)
    await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })
    expect(store.setupNeeded).toBe(false)
  })

  it('保存成功后清掉「稍后处理」的记录', async () => {
    localStorage.setItem('system_setup_dismissed', '1')
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const s = await loaded('unset', 'unset')
    await s.saveBasics({ currency: 'USD', timezone: 'Asia/Tokyo' })
    expect(s.isDismissed()).toBe(false)
  })
})

describe('useFirstRunSetup: 关闭与权限', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('关闭向导只在本会话内记住', async () => {
    const { useFirstRunSetup } = await fresh()
    const s = useFirstRunSetup()
    expect(s.isDismissed()).toBe(false)
    s.markDismissed()
    expect(s.isDismissed()).toBe(true)
    s.clearDismissed()
    expect(s.isDismissed()).toBe(false)
  })

  it('没有 provider:create 权限、或企业版处于全局视角时不能接入供应商', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue(LOCKED)
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const { useFirstRunSetup } = await fresh()
    const store = useUserStore()
    store.setPermissions(['provider:create'])
    const s = useFirstRunSetup()
    expect(s.canOnboardProviders.value).toBe(true)

    store.setPermissions([])
    expect(s.canOnboardProviders.value).toBe(false)
  })
})
