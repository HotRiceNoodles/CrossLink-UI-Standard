import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { readinessApi } from '@/api/readiness'
import StatsTimezoneBanner from '../stats-timezone-banner.vue'
import { useUserStore } from '@/store'
import type { ReadinessReport } from '@/types'

// 统计时区只在首次安装时需要配置，之后不再修改。向导已结束、时区却从未配置时，
// 仪表盘和企业版全局总览都靠这个提示条提醒用户。

vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))
vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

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
        },
      ]
    : [],
})

const UNSET = 'doctor.check.timezone.unset'
const OK = 'doctor.check.timezone.ok'

function session(options: { setupNeeded?: boolean; update?: boolean } = {}) {
  setActivePinia(createPinia())
  const store = useUserStore()
  store.setPermissions(options.update === false ? [] : ['system:update'])
  store.setSetupNeeded(!!options.setupNeeded)
  return store
}

async function mountBanner() {
  // 组件在加载时读取状态：先关后开等价于 onMounted + onActivated
  const wrapper = mount(StatsTimezoneBanner, {
    attachTo: document.body,
    global: { plugins: [i18n, ArcoVue] },
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

type BannerWrapper = Awaited<ReturnType<typeof mountBanner>>

const bannerText = (wrapper: BannerWrapper) =>
  wrapper.find('.stats-timezone-banner').exists()
    ? wrapper.find('.stats-timezone-banner').text()
    : ''

describe('stats-timezone-banner', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(readinessApi.get).mockReset()
  })

  it('时区未配置时显示提示条和操作按钮', async () => {
    session()
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(UNSET) })
    const wrapper = await mountBanner()
    expect(bannerText(wrapper)).toContain('No statistics timezone is configured')
    expect(wrapper.findAll('.stats-timezone-banner button').map((b) => b.text())).toContain(
      'Set timezone',
    )
    wrapper.unmount()
  })

  it('已配置后不再提示', async () => {
    session()
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(OK) })
    const wrapper = await mountBanner()
    expect(wrapper.find('.stats-timezone-banner').exists()).toBe(false)
    wrapper.unmount()
  })

  it('体检报告拿不到时不提示', async () => {
    session()
    vi.mocked(readinessApi.get).mockRejectedValue(new Error('network'))
    const wrapper = await mountBanner()
    expect(wrapper.find('.stats-timezone-banner').exists()).toBe(false)
    wrapper.unmount()
  })

  it('首装向导还没结束时由向导负责时区，不重复提示', async () => {
    session({ setupNeeded: true })
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(UNSET) })
    const wrapper = await mountBanner()
    expect(wrapper.find('.stats-timezone-banner').exists()).toBe(false)
    wrapper.unmount()
  })

  it('没有 system:update 权限的用户看不到入口', async () => {
    session({ update: false })
    vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(UNSET) })
    const wrapper = await mountBanner()
    expect(wrapper.find('.stats-timezone-banner').exists()).toBe(false)
    wrapper.unmount()
  })
})
