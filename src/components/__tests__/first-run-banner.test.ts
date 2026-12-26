import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { readinessApi } from '@/api/readiness'
import { systemConfigApi } from '@/api/system-config'
import { SETUP_REOPEN_EVENT } from '@/composables/use-first-run-setup'
import { useUserStore } from '@/store'
import type { ReadinessReport } from '@/types'

// 基础设定（统计时区、结算币种）没配完时的提醒：写明还差什么，点击打开首装向导。
// 仪表盘和企业版全局总览共用。

vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/system-config', () => ({ systemConfigApi: { get: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))

const reportWith = (timezone: 'unset' | 'done' | null): ReadinessReport => ({
  generated_at: '',
  tier: 'pro',
  setup_needed: false,
  summary: { danger: 0, warn: 0, info: 0, ok: 0 },
  checks: timezone
    ? [
        {
          id: 'timezone_configured',
          severity: 'info',
          title_key: 'doctor.check.timezone.title',
          detail_key:
            timezone === 'unset' ? 'doctor.check.timezone.unset' : 'doctor.check.timezone.ok',
        },
      ]
    : [],
})

const configWith = (
  currency: 'unset' | 'done' | null,
): Awaited<ReturnType<typeof systemConfigApi.get>> => ({
  data: {
    settings: { billing_currency: currency === 'done' ? 'EUR' : '' },
    meta: {
      billing_currency: {
        section: 'billing',
        source: currency === 'done' ? 'db' : 'default',
        restart_required: false,
        sensitive: false,
        type: 'string',
      },
    },
    loaded_at: '',
  },
})

type Item = 'unset' | 'done' | 'unknown'

async function mountBanner(options: { currency: Item; timezone: Item; update?: boolean }) {
  vi.resetModules()
  setActivePinia(createPinia())
  useUserStore().setPermissions(options.update === false ? [] : ['system:update'])
  const config = vi.mocked(systemConfigApi.get)
  const readiness = vi.mocked(readinessApi.get)
  config.mockReset()
  readiness.mockReset()
  if (options.currency === 'unknown') config.mockRejectedValue(new Error('x'))
  else config.mockResolvedValue(configWith(options.currency))
  if (options.timezone === 'unknown') readiness.mockRejectedValue(new Error('x'))
  else readiness.mockResolvedValue({ data: reportWith(options.timezone) })
  const { default: FirstRunBanner } = await import('../first-run-banner.vue')
  const wrapper = mount(FirstRunBanner, {
    attachTo: document.body,
    global: { plugins: [i18n, ArcoVue] },
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

const text = (key: string) => i18n.global.t(key)
const bodyText = () => document.body.textContent ?? ''

describe('first-run-banner', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('两项都没配：提醒条列出还差的两项', async () => {
    const wrapper = await mountBanner({ currency: 'unset', timezone: 'unset' })
    const body = bodyText()
    expect(body).toContain(text('firstRun.currencyLabel'))
    expect(body).toContain(text('setup.timezoneLabel'))
    expect(body).toContain(text('firstRun.continueSetup'))
    wrapper.unmount()
  })

  it('只缺币种：只列币种', async () => {
    const wrapper = await mountBanner({ currency: 'unset', timezone: 'done' })
    expect(bodyText()).toContain(text('firstRun.currencyLabel'))
    expect(bodyText()).not.toContain(text('setup.timezoneLabel'))
    wrapper.unmount()
  })

  it('都配好了不再提醒', async () => {
    const wrapper = await mountBanner({ currency: 'done', timezone: 'done' })
    expect(bodyText()).not.toContain(text('firstRun.continueSetup'))
    wrapper.unmount()
  })

  it('状态读取失败不提醒，避免误报', async () => {
    const wrapper = await mountBanner({ currency: 'unknown', timezone: 'unset' })
    expect(bodyText()).toContain(text('firstRun.continueSetup'))
    wrapper.unmount()
  })

  it('两路状态都读取失败：不提醒，避免误报', async () => {
    const wrapper = await mountBanner({ currency: 'unknown', timezone: 'unknown' })
    expect(bodyText()).not.toContain(text('firstRun.continueSetup'))
    wrapper.unmount()
  })

  it('只有一路读取失败：只列出确定没配的那一项', async () => {
    const wrapper = await mountBanner({ currency: 'unknown', timezone: 'unset' })
    expect(bodyText()).toContain(text('setup.timezoneLabel'))
    expect(bodyText()).not.toContain(text('firstRun.currencyLabel'))
    wrapper.unmount()
  })

  it('没有 system:update 权限的用户看不到入口', async () => {
    const wrapper = await mountBanner({ currency: 'unset', timezone: 'unset', update: false })
    expect(bodyText()).not.toContain(text('firstRun.continueSetup'))
    wrapper.unmount()
  })

  it('点「继续设置」打开首装向导', async () => {
    const wrapper = await mountBanner({ currency: 'unset', timezone: 'unset' })
    const opened = vi.fn()
    window.addEventListener(SETUP_REOPEN_EVENT, opened)
    const button = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text('firstRun.continueSetup'),
    )
    expect(button).toBeTruthy()
    button?.click()
    await flushPromises()
    expect(opened).toHaveBeenCalledTimes(1)
    window.removeEventListener(SETUP_REOPEN_EVENT, opened)
    wrapper.unmount()
  })
})
