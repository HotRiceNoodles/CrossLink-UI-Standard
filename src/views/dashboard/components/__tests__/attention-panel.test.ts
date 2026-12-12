import { mount, flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import ArcoVue from '@arco-design/web-vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n from '@/locale'
import AttentionPanel from '../attention-panel.vue'
import type { ProviderCircuit } from '@/types'
import type { ReadinessCheck } from '@/types/readiness'
import type { BudgetAttention } from '../../composables/attention'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: { template: '<div />' } },
    { path: '/key', name: 'key', component: { template: '<div />' } },
    { path: '/settings', name: 'settings', component: { template: '<div />' } },
  ],
})

function mountPanel(props: Record<string, unknown> = {}) {
  return mount(AttentionPanel, {
    props: { circuits: [], budgets: [], readiness: [], loading: false, ...props },
    global: { plugins: [i18n, ArcoVue, router] },
  })
}

function circuit(overrides: Partial<ProviderCircuit> = {}): ProviderCircuit {
  return {
    provider: 'prov-a',
    model: 'gpt-x',
    state: 'open',
    kind: 'persistent',
    recover_in_seconds: 60,
    open_count: 3,
    ...overrides,
  }
}

function budget(overrides: Partial<BudgetAttention> = {}): BudgetAttention {
  return {
    keyId: 1,
    keyName: 'key-a',
    period: 'day',
    usage: 9,
    budget: 10,
    ratio: 0.9,
    ...overrides,
  }
}

function check(overrides: Partial<ReadinessCheck> = {}): ReadinessCheck {
  return {
    id: 'check-a',
    severity: 'warn',
    title_key: 'doctor.check.encryptionKey.title',
    detail_key: 'doctor.check.encryptionKey.notConfigured',
    ...overrides,
  }
}

function rowTexts(wrapper: ReturnType<typeof mountPanel>): string[] {
  return wrapper.findAll('.attention-row .row-text').map((n) => n.text())
}

describe('attention-panel ordering and cap', () => {
  it('orders circuits > budgets > readiness danger > readiness warn', () => {
    const wrapper = mountPanel({
      readiness: [
        check({
          id: 'w',
          severity: 'warn',
          title_key: 'doctor.check.setupWizard.title',
        }),
        check({ id: 'd', severity: 'danger' }),
      ],
      budgets: [budget()],
      circuits: [circuit()],
    })
    expect(rowTexts(wrapper)).toEqual([
      i18n.global.t('dashboard.attention.circuitItem', {
        provider: 'prov-a',
        model: 'gpt-x',
      }),
      i18n.global.t('dashboard.attention.budgetItem', {
        name: 'key-a',
        period: i18n.global.t('dashboard.attention.period.day'),
        pct: 90,
      }),
      'Encryption key',
      'Setup wizard',
    ])
  })

  it('shows at most 5 rows plus the "n more" tail line', () => {
    const wrapper = mountPanel({
      circuits: Array.from({ length: 7 }, (_, i) => circuit({ model: `m-${i}` })),
    })
    expect(wrapper.findAll('.attention-row')).toHaveLength(5)
    const more = wrapper.find('.attention-more')
    expect(more.exists()).toBe(true)
    expect(more.text()).toBe(i18n.global.t('dashboard.attention.more', { n: 2 }))
  })

  it('renders overspent budget ratios unclamped', () => {
    const wrapper = mountPanel({ budgets: [budget({ ratio: 1.234 })] })
    expect(rowTexts(wrapper)[0]).toContain('123%')
  })

  it('account-level circuit uses the provider page label for the model part', () => {
    const wrapper = mountPanel({ circuits: [circuit({ model: '' })] })
    expect(rowTexts(wrapper)[0]).toBe(
      i18n.global.t('dashboard.attention.circuitItem', {
        provider: 'prov-a',
        model: i18n.global.t('provider.circuitAccountLevel'),
      }),
    )
  })
})

describe('attention-panel interactions', () => {
  it('reset button emits reset-circuit with the row circuit', async () => {
    const c = circuit()
    const wrapper = mountPanel({ circuits: [c] })
    await wrapper.find('.attention-row button').trigger('click')
    expect(wrapper.emitted('reset-circuit')).toEqual([[c]])
  })

  it('open_wizard readiness row dispatches the setup reopen event', async () => {
    const dispatch = vi.spyOn(window, 'dispatchEvent')
    const wrapper = mountPanel({
      readiness: [check({ fix_action: 'open_wizard' })],
    })
    await wrapper.find('.attention-row').trigger('click')
    const evt = dispatch.mock.calls[0][0] as CustomEvent
    expect(evt.type).toBe('reopen-system-setup')
  })

  it('budget row navigates to the key management page', async () => {
    const wrapper = mountPanel({ budgets: [budget()] })
    await wrapper.find('.attention-row').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('key')
  })
})

describe('attention-panel empty state', () => {
  it('shows the all-clear state when all inputs are empty', () => {
    const wrapper = mountPanel()
    expect(wrapper.find('.all-clear').exists()).toBe(true)
    expect(wrapper.find('.all-clear').text()).toContain(
      i18n.global.t('dashboard.attention.allClear'),
    )
    expect(wrapper.find('.attention-list').exists()).toBe(false)
  })

  it('does not show all-clear while loading', () => {
    expect(mountPanel({ loading: true }).find('.all-clear').exists()).toBe(false)
  })
})
