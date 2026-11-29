import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ArcoVue, { Message } from '@arco-design/web-vue'
import i18n from '@/locale'
import { modelApi } from '@/api/model'
import ProviderIndex from '../index.vue'

// ---- mocks：把所有 API 层替换为可控假实现 ----
const listCalls: number[] = []
let models: { id: number; provider_id: number; model_name: string; provider_model: string }[] = []
let nextModelId = 1

vi.mock('@/api/provider', () => ({
  providerApi: {
    list: vi.fn(async () => ({
      data: [
        {
          id: 1,
          name: 'anthropic-main',
          display_name: 'Anthropic',
          adapter_type: 'anthropic',
          base_url: 'https://api.anthropic.com',
          api_key: '',
          extra_config: {},
          status: 1,
          created_at: '',
          updated_at: '',
        },
      ],
    })),
    adapters: vi.fn(async () => ({ data: [] })),
    remoteModels: vi.fn(async () => ({
      data: {
        success: true,
        models: [
          { id: 'claude-opus-4', owned_by: 'anthropic' },
          { id: 'claude-sonnet-4', owned_by: 'anthropic' },
        ],
        latency_ms: 120,
      },
    })),
  },
}))

vi.mock('@/api/model', () => ({
  modelApi: {
    list: vi.fn(async () => {
      listCalls.push(Date.now())
      // 关键：返回新数组引用（axios 每次解析 JSON 都是新对象；
      // 复用同一引用会被 Vue 的 Object.is 判等跳过，测不出真问题）
      return { data: [...models] }
    }),
    create: vi.fn(async (data: { provider_id: number; model_name: string }) => {
      models.push({
        id: nextModelId++,
        provider_id: data.provider_id,
        model_name: data.model_name,
        provider_model: data.model_name,
      })
      return { data: models[models.length - 1] }
    }),
  },
}))

vi.mock('@/api/system-config', () => ({
  systemConfigApi: { get: vi.fn(async () => ({ data: { settings: {} } })) },
}))

vi.mock('@/store', () => ({
  useUserStore: () => ({ hasPermission: () => false, user: {} }),
}))

vi.mock('@/composables/use-onboarding-wizard', () => ({
  ONBOARDING_EVENT: 'onboarding',
  useOnboardingGuard: () => ({ blocked: { value: false }, runOnboarding: () => {} }),
}))

vi.mock('@arco-design/web-vue', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@arco-design/web-vue')>()
  return { ...orig, Message: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }
})

function mountPage() {
  return mount(ProviderIndex, { global: { plugins: [i18n, ArcoVue] } })
}

describe('provider remote import refresh', () => {
  beforeEach(() => {
    models = []
    nextModelId = 1
    listCalls.length = 0
    vi.clearAllMocks()
  })

  it('对照：挂载时已有模型 → 卡片直接渲染', async () => {
    models = [
      {
        id: 1,
        provider_id: 1,
        model_name: 'pre-existing-model',
        provider_model: 'pre-existing-model',
      },
    ]
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('pre-existing-model')
  })

  it('导入完成后重拉模型列表并渲染到卡片（on-before-ok 返回 true 关闭弹窗）', async () => {
    const wrapper = mountPage()
    await flushPromises()

    const vm = wrapper.vm as unknown as Record<string, unknown>
    const open = vm.openRemoteModels as (p: unknown) => void
    const importFn = vm.importRemoteModels as () => Promise<boolean>
    if (typeof open !== 'function' || typeof importFn !== 'function') {
      throw new Error('setup methods not accessible — adjust test strategy')
    }

    open({
      id: 1,
      name: 'anthropic-main',
      display_name: 'Anthropic',
      adapter_type: 'anthropic',
      base_url: '',
      api_key: '',
      extra_config: {},
      status: 1,
      created_at: '',
      updated_at: '',
    })
    await flushPromises()

    const callsBefore = listCalls.length
    const closed = await importFn()
    await flushPromises()

    // before-ok 契约：成功创建 → true（弹窗关闭），列表已刷新、卡片渲染新模型
    expect(closed).toBe(true)
    expect(listCalls.length).toBeGreaterThan(callsBefore)
    expect(wrapper.text()).toContain('claude-opus-4')
    expect(wrapper.text()).toContain('claude-sonnet-4')
    expect(Message.success).toHaveBeenCalled()
  })

  it('全部创建失败时弹窗保持打开（返回 false）并提示失败数', async () => {
    const wrapper = mountPage()
    await flushPromises()

    vi.mocked(modelApi.create).mockImplementation(async () => {
      throw new Error('boom')
    })

    const vm = wrapper.vm as unknown as Record<string, unknown>
    const open = vm.openRemoteModels as (p: unknown) => void
    const importFn = vm.importRemoteModels as () => Promise<boolean>
    open({
      id: 1,
      name: 'anthropic-main',
      display_name: 'Anthropic',
      adapter_type: 'anthropic',
      base_url: '',
      api_key: '',
      extra_config: {},
      status: 1,
      created_at: '',
      updated_at: '',
    })
    await flushPromises()

    const closed = await importFn()
    await flushPromises()

    expect(closed).toBe(false)
    expect(Message.warning).toHaveBeenCalled()
  })
})
