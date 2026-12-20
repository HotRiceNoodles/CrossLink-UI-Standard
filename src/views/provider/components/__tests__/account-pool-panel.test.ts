import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { providerApi } from '@/api/provider'
import type { Provider, ProviderAccount } from '@/types'
import AccountPoolPanel from '../account-pool-panel.vue'

vi.mock('@/api/provider', () => ({
  providerApi: {
    accounts: vi.fn(),
    planPresets: vi.fn(async () => ({ data: [] })),
    remoteModels: vi.fn(async () => ({ data: { success: false, models: [] } })),
  },
}))

vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

/** Setup state of a <script setup> component; VTU keeps it on the internal instance. */
const setupState = (wrapper: {
  vm: { $: unknown }
}): { quotaTooltip: (record: ProviderAccount) => string } =>
  (wrapper.vm.$ as unknown as { setupState: { quotaTooltip: (record: ProviderAccount) => string } })
    .setupState

const provider = { id: 7, name: 'anthropic-main' } as unknown as Provider

const account = {
  id: 1,
  name: 'acct-a',
  availability: 'healthy',
  extra_headers: {},
  // 5 of the 20 requests in the 5h window are used → 25%
  quota: {
    w5h: { requests: 5, usage_ratio: 0.25 },
    week: { requests: 40, usage_ratio: null },
    month: { requests: 100, usage_ratio: 0.5 },
  },
} as unknown as ProviderAccount

async function mountPanel() {
  const wrapper = mount(AccountPoolPanel, {
    props: { visible: true, provider },
    global: { plugins: [ArcoVue, i18n] },
  })
  await flushPromises()
  const state = setupState(wrapper)
  return { wrapper, state }
}

describe('account pool panel · quota ratios', () => {
  it('shows the usage ratio of each quota window', async () => {
    vi.mocked(providerApi.accounts).mockResolvedValue({
      data: { accounts: [account], summary: {} },
    } as never)
    const { state } = await mountPanel()

    const tooltip = state.quotaTooltip(account)
    expect(tooltip).toContain('25%')
    expect(tooltip).toContain('50%')
    // A window without a ratio must not claim 0%
    const weekLine = tooltip.split('\n')[1]
    expect(weekLine).toContain('Weekly')
    expect(weekLine).not.toContain('%')
  })
})
