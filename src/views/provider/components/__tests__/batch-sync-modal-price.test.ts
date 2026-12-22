import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { providerApi } from '@/api/provider'
import type { BatchSyncResult } from '@/types'
import { systemConfigApi } from '@/api/system-config'
import BatchSyncModal from '../batch-sync-modal.vue'

// 批量同步：输入框按每百万 Token 录入，提交给后端的 input_price 是每千单价。
// 回归背景：价格输入框的占位符曾硬编码为 "in $"，与单币种设计（部署结算币种）矛盾。

vi.mock('@/api/system-config', () => ({
  systemConfigApi: { get: vi.fn(async () => ({ data: { settings: {} } })) },
}))

vi.mock('@/api/provider', () => ({
  providerApi: { batchSyncModels: vi.fn() },
}))

function batchSyncResult(overrides: Partial<BatchSyncResult>): BatchSyncResult {
  return {
    upserted: 0,
    skipped: 0,
    errors: [],
    catalog_updated: false,
    wildcard_enabled: false,
    ...overrides,
  }
}

const provider = {
  id: 3,
  name: 'deepseek',
  display_name: 'DeepSeek',
  adapter_type: 'openai_compatible',
  base_url: '',
  api_key: '',
  extra_config: {},
  status: 1,
  created_at: '',
  updated_at: '',
}

type ModalState = {
  rows: { model_name: string; provider_model: string; inputPricePerMillion?: number }[]
  submit: () => Promise<void>
}

async function mountModal(currency = 'CNY') {
  vi.mocked(systemConfigApi.get).mockResolvedValue({
    data: { settings: { billing_currency: currency }, meta: {}, loaded_at: '' },
  })
  // 弹窗常驻在父组件里，靠 visible 的变化初始化行数据——所以要先关后开
  const wrapper = mount(BatchSyncModal, {
    props: { visible: false, provider, remoteModels: [] },
    global: { plugins: [i18n, ArcoVue] },
  })
  await flushPromises()
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

describe('batch-sync-modal 价格按每百万 Token 录入', () => {
  beforeEach(() => {
    vi.mocked(providerApi.batchSyncModels).mockReset()
    vi.mocked(providerApi.batchSyncModels).mockResolvedValue({
      data: batchSyncResult({ upserted: 2 }),
    })
  })

  it('占位符用部署结算币种 + 单位，不再写死美元', async () => {
    const cny = await mountModal('CNY')
    expect(cny.findComponent({ name: 'InputNumber' }).props('placeholder')).toBe('¥0.000 / 1M')
    cny.unmount()

    const usd = await mountModal('USD')
    expect(usd.findComponent({ name: 'InputNumber' }).props('placeholder')).toBe('$0.000 / 1M')
    usd.unmount()
  })

  it('提交时把每百万单价换算成每千；留空的行发 null（不更新价格）', async () => {
    const wrapper = await mountModal()
    const state = (wrapper.vm.$ as unknown as { setupState: ModalState }).setupState
    state.rows = [
      { model_name: 'deepseek-chat', provider_model: 'deepseek-chat', inputPricePerMillion: 2 },
      { model_name: 'deepseek-reasoner', provider_model: 'deepseek-reasoner' },
    ]
    await state.submit()
    await flushPromises()

    expect(providerApi.batchSyncModels).toHaveBeenCalledTimes(1)
    const [, body] = vi.mocked(providerApi.batchSyncModels).mock.calls[0]
    expect(body.models[0].input_price).toBe(0.002)
    expect(body.models[1].input_price).toBeNull()
    wrapper.unmount()
  })
})
