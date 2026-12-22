import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { modelApi } from '@/api/model'
import { systemConfigApi } from '@/api/system-config'
import ModelForm from '../model-form.vue'

// 价格按每百万 Token 录入，接口按每千 Token 收发；换算只在绑定层，
// formData.input_price / output_price 始终是后端单位。本测试钉住这条链路。

vi.mock('@/api/system-config', () => ({
  systemConfigApi: { get: vi.fn(async () => ({ data: { settings: {} } })) },
}))

vi.mock('@/api/model', () => ({
  modelApi: { create: vi.fn(), update: vi.fn(), list: vi.fn(async () => ({ data: [] })) },
}))

vi.mock('@/api/system', () => ({
  systemApi: { gatewayCapabilities: vi.fn(async () => ({ data: {} })) },
}))

const provider = {
  id: 1,
  name: 'openai-main',
  display_name: 'OpenAI',
  adapter_type: 'openai_compatible',
  base_url: '',
  api_key: '',
  extra_config: {},
  status: 1,
  created_at: '',
  updated_at: '',
}

/** 接口里的每千单价：输入 0.0014（= 每百万 1.4），输出 0.014（= 每百万 14） */
const model = {
  id: 7,
  provider_id: 1,
  model_name: 'gpt-4o',
  provider_model: 'gpt-4o',
  weight: 1,
  priority: 1,
  status: 1,
  max_context: 128000,
  input_price: 0.0014,
  output_price: 0.014,
  routing_strategy: 'weighted_random',
  extra_config: {},
  created_at: '',
  updated_at: '',
}

type FormState = {
  formData: {
    input_price: number | null | undefined
    output_price: number | null | undefined
  }
  handleSubmit: () => Promise<void>
}

function state(wrapper: ReturnType<typeof mount>) {
  return (wrapper.vm.$ as unknown as { setupState: FormState }).setupState
}

/** 模板里第 4、5 个数字输入框分别是输入价、输出价 */
function priceInputs(wrapper: ReturnType<typeof mount>) {
  const inputs = wrapper.findAllComponents({ name: 'InputNumber' })
  return { input: inputs[3], output: inputs[4] }
}

async function mountEdit() {
  // 表单在抽屉里常驻，靠 visible 的变化把编辑对象灌进 formData——所以要先关后开
  const wrapper = mount(ModelForm, {
    props: { visible: false, isEdit: true, model, providerList: [provider] },
    global: { plugins: [i18n, ArcoVue] },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

describe('model-form 价格按每百万 Token 录入', () => {
  beforeEach(() => {
    vi.mocked(modelApi.update).mockReset()
    vi.mocked(modelApi.update).mockResolvedValue({ data: model })
  })

  it('编辑态把接口的每千单价换算成每百万展示', async () => {
    const wrapper = await mountEdit()
    const { input, output } = priceInputs(wrapper)
    expect(input.props('modelValue')).toBe(1.4)
    expect(output.props('modelValue')).toBe(14)
    wrapper.unmount()
  })

  it('录入 2.5 后 formData 里是每千 0.0025；清空回到 null 而不是 0', async () => {
    const wrapper = await mountEdit()
    const { input } = priceInputs(wrapper)
    input.vm.$emit('update:modelValue', 2.5)
    await flushPromises()
    expect(state(wrapper).formData.input_price).toBe(0.0025)

    input.vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(state(wrapper).formData.input_price).toBeNull()
    wrapper.unmount()
  })

  it('提交给后端的是每千单价，未改动的价格原样回传', async () => {
    const wrapper = await mountEdit()
    priceInputs(wrapper).input.vm.$emit('update:modelValue', 2.5)
    await flushPromises()
    await state(wrapper).handleSubmit()
    await flushPromises()

    expect(modelApi.update).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(modelApi.update).mock.calls[0][1] as {
      input_price: number | null
      output_price: number | null
    }
    expect(payload.input_price).toBe(0.0025)
    expect(payload.output_price).toBe(0.014)
    wrapper.unmount()
  })

  it('标签带单位，占位符用部署结算币种而不是写死的美元', async () => {
    vi.mocked(systemConfigApi.get).mockResolvedValue({
      data: { settings: { billing_currency: 'USD' }, meta: {}, loaded_at: '' },
    })
    const wrapper = await mountEdit()
    const { input } = priceInputs(wrapper)
    expect(input.props('placeholder')).toBe('$0.000')
    const labels = document.body.textContent ?? ''
    expect(labels).toContain('Input Price / 1M tokens')
    wrapper.unmount()
  })
})
