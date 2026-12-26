import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { useUserStore } from '@/store'
import StepChecklist from '../first-run-wizard/step-checklist.vue'
import { SETTINGS_TAB_EVENT } from '@/views/settings/config-registry'
import type { ReadinessCheck, ReadinessReport, ReadinessSeverity } from '@/types'

// 首装向导完成页：跳过了接入供应商时，列出之后可以随时修改的配置。

const { push } = vi.hoisted(() => ({ push: vi.fn(async () => undefined) }))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
}))

function check(id: string, detail: string, severity: ReadinessSeverity): ReadinessCheck {
  return { id, severity, title_key: '', detail_key: detail }
}

const report: ReadinessReport = {
  generated_at: '',
  tier: 'pro',
  setup_needed: false,
  summary: { danger: 0, warn: 0, info: 0, ok: 0 },
  checks: [
    check('api_key_exists', 'doctor.check.apiKey.none', 'warn'),
    check('providers_configured', 'doctor.check.providers.none', 'info'),
    check('gateway_base_url', 'doctor.check.baseUrl.unset', 'info'),
    check('smtp_configured', 'doctor.check.smtp.proUnset', 'info'),
    check('encryption_key', 'doctor.check.encryptionKey.notConfigured', 'warn'),
  ],
}

function mountChecklist(options: {
  report: ReadinessReport | null
  tier: 'pro' | 'community'
  permissions?: string[]
}) {
  setActivePinia(createPinia())
  const store = useUserStore()
  store.setTier(options.tier)
  store.setPermissions(options.permissions ?? [])
  return mount(StepChecklist, {
    props: { report: options.report },
    global: { plugins: [i18n, ArcoVue] },
  })
}

const text = (key: string) => i18n.global.t(key)

describe('step-checklist', () => {
  beforeEach(() => {
    push.mockClear()
  })

  it('列出可随时修改的配置，并显示体检报告给出的状态', () => {
    const wrapper = mountChecklist({ report, tier: 'pro' })
    const rows = wrapper.findAll('.checklist-row').map((r) => r.text())
    expect(rows.length).toBe(6)
    expect(rows.some((r) => r.includes(text('firstRun.createKey')))).toBe(true)
    expect(rows.some((r) => r.includes(text('firstRun.captcha')))).toBe(true)
    expect(rows.some((r) => r.includes(text('doctor.check.baseUrl.title')))).toBe(true)
    expect(rows.some((r) => r.includes(text('doctor.check.apiKey.none')))).toBe(true)
    wrapper.unmount()
  })

  it('通知邮件只在支持它的版本显示', () => {
    const wrapper = mountChecklist({ report, tier: 'community' })
    const rows = wrapper.findAll('.checklist-row').map((r) => r.text())
    expect(rows.length).toBe(5)
    expect(rows.some((r) => r.includes(text('doctor.check.smtp.title')))).toBe(false)
    wrapper.unmount()
  })

  it('拿不到体检报告时仍然列出各项，只是不带状态', () => {
    const wrapper = mountChecklist({ report: null, tier: 'pro' })
    expect(wrapper.findAll('.checklist-row')).toHaveLength(6)
    expect(wrapper.findAll('.arco-tag')).toHaveLength(0)
    wrapper.unmount()
  })

  it('加密密钥只显示状态，没有跳转', () => {
    const wrapper = mountChecklist({ report, tier: 'pro' })
    const rows = wrapper.findAll('.checklist-row')
    const encryption = rows.find((r) => r.text().includes(text('doctor.check.encryptionKey.title')))
    expect(encryption?.element.tagName).toBe('DIV')
    wrapper.unmount()
  })

  it('点有去向的项：先通知父组件，再跳转', async () => {
    const wrapper = mountChecklist({ report, tier: 'pro', permissions: ['system:view'] })
    const heard: unknown[] = []
    const onSwitch = (e: Event) => heard.push((e as CustomEvent).detail)
    window.addEventListener(SETTINGS_TAB_EVENT, onSwitch)

    // 第一项是「创建 API 密钥」
    await wrapper.findAll('button.checklist-row')[0].trigger('click')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'key' })
    expect(wrapper.emitted('navigate')).toHaveLength(1)
    expect(heard).toEqual([])

    // 基础 URL → 设置页的运行时配置分区
    await wrapper.findAll('button.checklist-row')[2].trigger('click')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'settings' })
    expect(heard).toEqual([{ tab: 'config' }])

    window.removeEventListener(SETTINGS_TAB_EVENT, onSwitch)
    wrapper.unmount()
  })

  it('没有查看系统配置权限时，设置页的项只打开页面、不切分区', async () => {
    const wrapper = mountChecklist({ report, tier: 'pro' })
    const heard: unknown[] = []
    const onSwitch = (e: Event) => heard.push((e as CustomEvent).detail)
    window.addEventListener(SETTINGS_TAB_EVENT, onSwitch)

    await wrapper.findAll('button.checklist-row')[3].trigger('click')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'settings' })
    expect(heard).toEqual([])

    window.removeEventListener(SETTINGS_TAB_EVENT, onSwitch)
    wrapper.unmount()
  })
})
