import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { systemConfigApi } from '@/api/system-config'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import type { ReadinessReport, SystemConfigUpdateResponse } from '@/types'

// 首装向导第一步：保存后不可修改的统计时区 + 结算币种。
// 币种不预填默认值（之前默认 CNY 被静默锁死），已配置过的项只读。

vi.mock('@/api/system-config', () => ({ systemConfigApi: { get: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))
vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

const reportWith = (timezone: 'unset' | 'done'): ReadinessReport => ({
  generated_at: '',
  tier: 'pro',
  setup_needed: false,
  summary: { danger: 0, warn: 0, info: 0, ok: 0 },
  checks: [
    {
      id: 'timezone_configured',
      severity: 'info',
      title_key: 'doctor.check.timezone.title',
      detail_key: timezone === 'unset' ? 'doctor.check.timezone.unset' : 'doctor.check.timezone.ok',
      ...(timezone === 'done' ? { detail_params: { timezone: 'Asia/Tokyo' } } : {}),
    },
  ],
})

const configWith = (locked: boolean): Awaited<ReturnType<typeof systemConfigApi.get>> => ({
  data: {
    settings: { billing_currency: locked ? 'EUR' : '' },
    meta: {
      billing_currency: {
        section: 'billing',
        source: locked ? 'db' : 'default',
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

type StepState = {
  currency: string
  timezone: string
  canSave: boolean
  save: () => Promise<boolean>
}

async function mountStep(state: { currency: 'unset' | 'done'; timezone: 'unset' | 'done' }) {
  vi.resetModules()
  setActivePinia(createPinia())
  vi.mocked(systemConfigApi.get).mockResolvedValue(configWith(state.currency === 'done'))
  vi.mocked(readinessApi.get).mockResolvedValue({ data: reportWith(state.timezone) })
  const { useFirstRunSetup } = await import('@/composables/use-first-run-setup')
  const { default: StepBasics } = await import('../first-run-wizard/step-basics.vue')
  await useFirstRunSetup().loadFirstRunState()
  const wrapper = mount(StepBasics, { global: { plugins: [i18n, ArcoVue] } })
  await flushPromises()
  const step = (wrapper.vm.$ as unknown as { setupState: StepState }).setupState
  return { wrapper, step }
}

describe('step-basics', () => {
  beforeEach(() => {
    vi.mocked(systemConfigApi.update).mockReset()
    vi.mocked(setupApi.apply).mockReset()
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
  })

  it('两项都没配：都可以编辑，时区预选浏览器所在时区，币种不预填', async () => {
    const { wrapper, step } = await mountStep({ currency: 'unset', timezone: 'unset' })
    expect(step.timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    expect(step.currency).toBe('')
    expect(wrapper.findComponent({ name: 'Select' }).exists()).toBe(true)
    // 币种没选就不能继续
    expect(step.canSave).toBe(false)
    wrapper.unmount()
  })

  it('选了币种才能保存；保存时两项分别走各自的接口', async () => {
    const { wrapper, step } = await mountStep({ currency: 'unset', timezone: 'unset' })
    step.currency = 'usd'
    await flushPromises()
    expect(step.canSave).toBe(true)
    expect(await step.save()).toBe(true)

    expect(systemConfigApi.update).toHaveBeenCalledWith({ billing_currency: 'USD' })
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('saved')).toHaveLength(1)
    wrapper.unmount()
  })

  it('币种代码不合法时不能保存并给出提示', async () => {
    const { wrapper, step } = await mountStep({ currency: 'unset', timezone: 'unset' })
    step.currency = 'US'
    await flushPromises()
    expect(step.canSave).toBe(false)
    expect(wrapper.text()).toContain('Enter a three-letter currency code')
    wrapper.unmount()
  })

  it('两项都已配置：只读展示当前值，保存不发起任何请求', async () => {
    const { wrapper, step } = await mountStep({ currency: 'done', timezone: 'done' })
    // 只读输入框的值在 input 上，不在文本里
    const lockedValues = wrapper
      .findAll('.locked-value input')
      .map((i) => (i.element as HTMLInputElement).value)
    expect(lockedValues).toEqual(['Asia/Tokyo', 'EUR €'])
    expect(wrapper.findAll('.locked-value')).toHaveLength(2)
    expect(step.canSave).toBe(true)
    expect(await step.save()).toBe(true)
    expect(systemConfigApi.update).not.toHaveBeenCalled()
    expect(setupApi.apply).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('只缺时区：币种只读，保存只提交时区', async () => {
    const { wrapper, step } = await mountStep({ currency: 'done', timezone: 'unset' })
    expect(wrapper.findAll('.locked-value')).toHaveLength(1)
    expect(await step.save()).toBe(true)
    expect(systemConfigApi.update).not.toHaveBeenCalled()
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('保存失败：留在本步、显示后端的错误信息，不通知父组件', async () => {
    vi.mocked(setupApi.apply).mockRejectedValue({
      response: { data: { error: 'timezone must be a valid IANA name' } },
    })
    const { wrapper, step } = await mountStep({ currency: 'done', timezone: 'unset' })
    expect(await step.save()).toBe(false)
    await flushPromises()
    expect(wrapper.emitted('saved')).toBeUndefined()
    expect(wrapper.text()).toContain('timezone must be a valid IANA name')
    wrapper.unmount()
  })
})
