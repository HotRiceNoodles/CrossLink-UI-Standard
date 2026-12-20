import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { providerApi } from '@/api/provider'
import type { AccountTestResult, Provider, ProviderAccount } from '@/types'
import AccountPoolPanel from '../account-pool-panel.vue'

vi.mock('@/api/provider', () => ({
  providerApi: {
    accounts: vi.fn(),
    planPresets: vi.fn(async () => ({ data: [] })),
    remoteModels: vi.fn(async () => ({ data: { success: false, models: [] } })),
    testAccount: vi.fn(),
  },
}))

vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

interface PanelState {
  quotaTooltip: (record: ProviderAccount) => string
  testAccount: (record: ProviderAccount) => Promise<void>
}

/** Setup state of a <script setup> component; VTU keeps it on the internal instance. */
const setupState = (wrapper: { vm: { $: unknown } }): PanelState =>
  (wrapper.vm.$ as unknown as { setupState: PanelState }).setupState

const provider = { id: 7, name: 'anthropic-main' } as unknown as Provider

const account = {
  id: 1,
  name: 'acct-a',
  availability: 'healthy',
  extra_headers: {},
  // 5 of the 20 requests in the 5h window are used → 25%
  quota: {
    w5h: { requests: 5, tokens: 500, usage_ratio: 0.25 },
    week: { requests: 40, tokens: 4000, usage_ratio: null },
    month: { requests: 100, tokens: 10000, usage_ratio: 0.5 },
  },
} as unknown as ProviderAccount

async function mountPanel() {
  vi.mocked(providerApi.accounts).mockResolvedValue({
    data: { accounts: [account], summary: {} },
  } as never)
  const wrapper = mount(AccountPoolPanel, {
    props: { visible: true, provider },
    global: { plugins: [ArcoVue, i18n] },
  })
  await flushPromises()
  return { wrapper, state: setupState(wrapper) }
}

const expandedRow = (wrapper: Awaited<ReturnType<typeof mountPanel>>['wrapper']) =>
  wrapper.find('.expand-body')

describe('account pool panel · quota ratios', () => {
  it('shows the usage ratio of each quota window', async () => {
    const { state } = await mountPanel()

    const tooltip = state.quotaTooltip(account)
    expect(tooltip).toContain('25%')
    expect(tooltip).toContain('50%')
    // A window without a ratio must not claim 0%
    const weekLine = tooltip.split('\n')[1]
    expect(weekLine).toContain('Weekly')
    expect(weekLine).not.toContain('%')
  })

  it('lists the quota windows with their ratios in the expandable row', async () => {
    const { wrapper } = await mountPanel()

    // Collapsed by default; the toggle is what reveals the details.
    expect(expandedRow(wrapper).exists()).toBe(false)
    const toggle = wrapper.find('.arco-table-expand-btn')
    expect(toggle.exists()).toBe(true)
    await toggle.trigger('click')
    await flushPromises()

    const text = expandedRow(wrapper).text()
    expect(text).toContain('(25%)')
    expect(text).toContain('(50%)')
    expect(text).not.toContain('(0%)')
    expect(text).toContain('500 tokens')
  })

  it('shows the connectivity test result in the expandable row', async () => {
    const { wrapper, state } = await mountPanel()
    await wrapper.find('.arco-table-expand-btn').trigger('click')
    await flushPromises()
    expect(expandedRow(wrapper).text()).not.toContain(i18n.global.t('provider.testResultLabel'))

    vi.mocked(providerApi.testAccount).mockResolvedValue({
      data: { success: true, latency_ms: 120 } as AccountTestResult,
    } as never)
    await state.testAccount(account)
    await flushPromises()

    const text = expandedRow(wrapper).text()
    expect(text).toContain(i18n.global.t('provider.testResultLabel'))
    expect(text).toContain('120ms')
  })
})
