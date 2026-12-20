import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { Stubs } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import UsageStatistics from '../index.vue'

// The days of every /usage/daily request, newest last.
const { dailyDays } = vi.hoisted(() => ({ dailyDays: [] as number[] }))

vi.mock('@/api/usage', () => ({
  usageApi: {
    stats: vi.fn(async () => ({ data: {} })),
    daily: vi.fn(async (query: { days: number }) => {
      dailyDays.push(query.days)
      return { data: [] }
    }),
    models: vi.fn(async () => ({ data: [] })),
    teamStats: vi.fn(async () => ({ data: [] })),
    templateStats: vi.fn(async () => ({ data: [] })),
    sessions: vi.fn(async () => ({ data: { items: [], total: 0 } })),
  },
}))
vi.mock('@/api/model', () => ({ modelApi: { list: vi.fn(async () => ({ data: [] })) } }))
vi.mock('@/api/provider', () => ({ providerApi: { list: vi.fn(async () => ({ data: [] })) } }))
vi.mock('@/api/key', () => ({ keyApi: { list: vi.fn(async () => ({ data: [] })) } }))
vi.mock('@/api/rbac', () => ({ teamApi: { list: vi.fn(async () => ({ data: [] })) } }))
vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))
// The page reads the query on mount and pushes on drill-down; no router here.
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))

// The panels and charts are not under test (the charts need a canvas). Only the
// Arco controls stay real, so the radio group is exercised as a user would.
const PANELS = [
  'KpiCards',
  'CachePanel',
  'PlanSummaryPanel',
  'SessionsPanel',
  'AttributionPanel',
  'ReconciliationPanel',
  'UsageTrendChart',
  'DistributionTable',
  'RoutingPanel',
]
const PANEL_STUBS: Stubs = Object.fromEntries(PANELS.map((name) => [name, true]))

/** `days` of the most recent /usage/daily request. */
const lastDailyDays = () => dailyDays[dailyDays.length - 1]

describe('usage statistics page · time range control', () => {
  beforeEach(() => {
    dailyDays.length = 0
  })

  async function mountPage() {
    const wrapper = mount(UsageStatistics, {
      global: {
        plugins: [ArcoVue, i18n, createPinia()],
        stubs: PANEL_STUBS,
      },
    })
    await flushPromises()
    return wrapper
  }

  it('selects the default preset and re-queries when another one is picked', async () => {
    const wrapper = await mountPage()

    // The preset is the radio input's value; the checked one is the selection.
    const radios = () =>
      wrapper.findAll('input[type="radio"]').map((input) => input.element as HTMLInputElement)
    const checked = () => radios().find((input) => input.checked)?.value

    expect(checked()).toBe('7d')
    expect(lastDailyDays()).toBe(7)

    await wrapper.find('input[type="radio"][value="30d"]').setValue()
    await flushPromises()

    expect(checked()).toBe('30d')
    expect(lastDailyDays()).toBe(30)
  })

  const resetButton = (wrapper: Awaited<ReturnType<typeof mountPage>>) =>
    wrapper.findAll('button').find((button) => button.text() === i18n.global.t('common.reset'))

  it('re-queries exactly once when reset returns to the default preset', async () => {
    const wrapper = await mountPage()
    await wrapper.find('input[type="radio"][value="30d"]').setValue()
    await flushPromises()
    const before = dailyDays.length
    expect(dailyDays.length).toBeGreaterThan(1)

    const reset = resetButton(wrapper)
    expect(reset).toBeDefined()
    await reset!.trigger('click')
    await flushPromises()

    // Putting the preset back makes the range watcher re-query, so the reset
    // handler must not add a second, competing batch of requests.
    expect(dailyDays.length).toBe(before + 1)
    expect(lastDailyDays()).toBe(7)
  })

  it('still re-queries on reset when the preset is already the default', async () => {
    const wrapper = await mountPage()
    const before = dailyDays.length

    const reset = resetButton(wrapper)
    expect(reset).toBeDefined()
    await reset!.trigger('click')
    await flushPromises()

    expect(dailyDays.length).toBe(before + 1)
  })
})
