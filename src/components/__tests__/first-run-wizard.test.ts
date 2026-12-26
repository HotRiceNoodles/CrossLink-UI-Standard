import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { systemConfigApi } from '@/api/system-config'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import { useUserStore } from '@/store'
import type { ReadinessReport, SystemConfigUpdateResponse } from '@/types'

// 首装向导：基础设定（不可修改）→ 接入供应商（可跳过）→ 完成。

vi.mock('@/api/system-config', () => ({ systemConfigApi: { get: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))
vi.mock('@/api/onboarding', () => ({
  onboardingApi: { probe: vi.fn(), commit: vi.fn() },
}))
vi.mock('@/api/provider', () => ({
  providerApi: {
    adapters: vi.fn(async () => ({ data: [] })),
    list: vi.fn(async () => ({ data: [] })),
  },
}))
vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

type Item = 'unset' | 'done'

const reportWith = (timezone: Item): ReadinessReport => ({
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

const text = (key: string) => i18n.global.t(key)
/** 步骤条里当前高亮的那一步的标题。Arco 的 current 从 1 开始计。 */
const activeStep = () =>
  document.body
    .querySelector('.arco-modal .wizard-steps .arco-steps-item-active .arco-steps-item-title')
    ?.textContent?.trim()

const bodyText = () => document.body.textContent ?? ''
// 测试 DOM 里只有这一个弹窗，直接找全部按钮
const buttons = () => [...document.body.querySelectorAll('button')]
/** 面板用 v-show 切换：隐藏的面板和里面的组件仍在 DOM/组件树里，所以要看可见性 */
const panelVisible = (index: number) =>
  (document.body.querySelectorAll('.wizard-panel')[index] as HTMLElement | undefined)?.style
    .display !== 'none'
const buttonByText = (label: string) => buttons().find((b) => b.textContent?.trim() === label)
const clickButton = async (label: string) => {
  const button = buttonByText(label)
  expect(button, `button "${label}"`).toBeTruthy()
  button?.click()
  await flushPromises()
  await flushPromises()
}

async function openWizard(
  state: { currency: Item | 'unknown'; timezone: Item | 'unknown' },
  permissions = ['system:update', 'provider:create'],
) {
  vi.resetModules()
  setActivePinia(createPinia())
  vi.mocked(systemConfigApi.get).mockResolvedValue(configWith(state.currency === 'done'))
  vi.mocked(readinessApi.get).mockResolvedValue({
    data: reportWith(state.timezone === 'done' ? 'done' : 'unset'),
  })
  if (state.currency === 'unknown') vi.mocked(systemConfigApi.get).mockRejectedValue(new Error('x'))
  if (state.timezone === 'unknown') vi.mocked(readinessApi.get).mockRejectedValue(new Error('x'))
  const { default: FirstRunWizard } = await import('../first-run-wizard.vue')
  useUserStore().setPermissions(permissions)
  const wrapper = mount(FirstRunWizard, {
    props: { visible: false },
    attachTo: document.body,
    global: { plugins: [i18n, ArcoVue] },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  await flushPromises()
  return wrapper
}

const UPDATE_OK: SystemConfigUpdateResponse = {
  applied: ['billing_currency'],
  deleted: [],
  restart_required_applied: [],
}

type StepState = { currency: string; canSave: boolean }

function basicsStep(wrapper: Awaited<ReturnType<typeof openWizard>>) {
  const step = wrapper.findComponent({ name: 'step-basics' })
  expect(step.exists()).toBe(true)
  return (step.vm.$ as unknown as { setupState: StepState }).setupState
}

describe('first-run-wizard', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    vi.mocked(systemConfigApi.update).mockReset()
    vi.mocked(setupApi.apply).mockReset()
    vi.mocked(systemConfigApi.update).mockResolvedValue(UPDATE_OK)
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
  })

  it('首装：从基础设定开始，没选币种不能继续', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    expect(bodyText()).toContain(text('firstRun.immutableWarning'))
    expect(basicsStep(wrapper).currency).toBe('')
    expect(buttonByText(text('firstRun.saveAndContinue'))?.disabled).toBe(true)
    expect(activeStep()).toBe(text('firstRun.steps.basics'))
    wrapper.unmount()
  })

  it('保存基础设定后进入接入供应商，写入的是币种和时区', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    basicsStep(wrapper).currency = 'usd'
    await flushPromises()
    await clickButton(text('firstRun.saveAndContinue'))

    expect(systemConfigApi.update).toHaveBeenCalledWith({ billing_currency: 'USD' })
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    expect(panelVisible(1)).toBe(true)
    wrapper.unmount()
  })

  it('接入供应商选「稍后再接入」→ 完成页显示已锁定的设定和后续清单', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    basicsStep(wrapper).currency = 'USD'
    await flushPromises()
    await clickButton(text('firstRun.saveAndContinue'))
    await clickButton(text('firstRun.providerLater'))

    const body = bodyText()
    expect(body).toContain('USD')
    expect(body).toContain(text('firstRun.checklistTitle'))
    expect(panelVisible(2)).toBe(true)
    // 已经在完成页：步骤条高亮的必须是「完成」，而不是停在「接入供应商」
    expect(activeStep()).toBe(text('firstRun.steps.done'))
    wrapper.unmount()
  })

  it('完成页点「完成」关闭向导，并记下接入向导已结束', async () => {
    const wrapper = await openWizard({ currency: 'done', timezone: 'done' }, ['system:update'])
    // 没有 provider:create 权限：第二步只有「稍后再接入」
    // 第二步不显示接入表单，只有说明和「稍后再接入」
    expect(bodyText()).toContain(text('firstRun.providerBlocked'))
    expect(wrapper.findComponent({ name: 'onboarding-flow' }).exists()).toBe(false)
    await clickButton(text('firstRun.providerLater'))
    expect(bodyText()).toContain(text('firstRun.checklistTitle'))
    await clickButton(text('onboarding.finish'))
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(localStorage.getItem('onboarding_done')).toBe('1')
    wrapper.unmount()
  })

  it('基础设定都已配好：直接到接入供应商，不再显示第一步', async () => {
    const wrapper = await openWizard({ currency: 'done', timezone: 'done' })
    expect(panelVisible(0)).toBe(false)
    expect(panelVisible(1)).toBe(true)
    expect(systemConfigApi.update).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('只为接入供应商而打开时，「稍后再接入」等同于取消：直接关闭，不出完成页', async () => {
    const wrapper = await openWizard({ currency: 'done', timezone: 'done' })
    await clickButton(text('firstRun.providerLater'))
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(panelVisible(2)).toBe(false)
    wrapper.unmount()
  })

  it('基础设定没保存就关闭：记为「稍后处理」，由提醒条继续跟进', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    await clickButton(text('firstRun.later'))
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(localStorage.getItem('system_setup_dismissed')).toBe('1')
    wrapper.unmount()
  })

  it('状态读取失败：留在第一步并说明原因，不放行也不能保存', async () => {
    const wrapper = await openWizard({ currency: 'unknown', timezone: 'unknown' })
    expect(bodyText()).toContain(text('firstRun.loadFailed'))
    expect(buttonByText(text('firstRun.saveAndContinue'))?.disabled).toBe(true)
    wrapper.unmount()
  })

  it('基础设定已完成、只是在接入供应商那步关掉：记下「已处理」，之后不再自动弹', async () => {
    const wrapper = await openWizard({ currency: 'done', timezone: 'done' })
    document.body.querySelector('.arco-modal-close-btn')?.dispatchEvent(new MouseEvent('click'))
    await flushPromises()
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(localStorage.getItem('onboarding_done')).toBe('skip')
    // 基础设定没问题，不该留下「稍后处理」的记录
    expect(localStorage.getItem('system_setup_dismissed')).toBeNull()
    wrapper.unmount()
  })

  it('基础设定保存后又在接入供应商那步关掉：同样算「已处理」', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    basicsStep(wrapper).currency = 'USD'
    await flushPromises()
    await clickButton(text('firstRun.saveAndContinue'))
    document.body.querySelector('.arco-modal-close-btn')?.dispatchEvent(new MouseEvent('click'))
    await flushPromises()
    expect(localStorage.getItem('onboarding_done')).toBe('skip')
    expect(localStorage.getItem('system_setup_dismissed')).toBeNull()
    wrapper.unmount()
  })

  it('基础设定没保存就点右上角关闭：同样是「稍后处理」', async () => {
    const wrapper = await openWizard({ currency: 'unset', timezone: 'unset' })
    document.body.querySelector('.arco-modal-close-btn')?.dispatchEvent(new MouseEvent('click'))
    await flushPromises()
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(localStorage.getItem('system_setup_dismissed')).toBe('1')
    expect(localStorage.getItem('onboarding_done')).toBeNull()
    wrapper.unmount()
  })
})
