import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import ProviderForm from '../provider-form.vue'
import type { Adapter, Provider } from '@/types'

// 新建供应商时适配器类型默认选中 OpenAI Compatible（用得最多）。
// 编辑时保持供应商原有的适配器；列表里没有这个适配器时保持不选。

function adapter(type: string): Adapter {
  return {
    type,
    display_name: type,
    description: '',
    needs_base_url: true,
    needs_api_key: true,
    base_url_default: '',
    protocol_base_urls: {},
    capabilities: [],
    extra_fields: [],
    minimum_tier: '',
  }
}

const openai = adapter('openai_compatible')
const anthropic = adapter('anthropic')
const ollama = adapter('ollama')

const provider: Provider = {
  id: 7,
  name: 'anthropic-main',
  display_name: 'Anthropic',
  adapter_type: 'anthropic',
  base_url: '',
  api_key: '',
  extra_config: {},
  status: 1,
  created_at: '',
  updated_at: '',
}

async function openForm(props: Record<string, unknown> = {}) {
  // 表单在抽屉里常驻，靠 visible 的变化初始化：先关后开
  const wrapper = mount(ProviderForm, {
    props: { visible: false, isEdit: false, adapterList: [anthropic, openai, ollama], ...props },
    global: { plugins: [i18n, ArcoVue] },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

const selected = (wrapper: Awaited<ReturnType<typeof openForm>>) =>
  (wrapper.vm.$ as unknown as { setupState: { formData: { adapter_type: string } } }).setupState
    .formData.adapter_type

describe('provider-form 新建时的默认适配器', () => {
  it('打开新建表单时默认选中 OpenAI Compatible', async () => {
    const wrapper = await openForm()
    expect(selected(wrapper)).toBe('openai_compatible')
    wrapper.unmount()
  })

  it('适配器列表比抽屉打开得晚：列表到了之后补上默认值', async () => {
    const wrapper = await openForm({ adapterList: [] })
    expect(selected(wrapper)).toBe('')
    await wrapper.setProps({ adapterList: [anthropic, ollama, openai] })
    await flushPromises()
    expect(selected(wrapper)).toBe('openai_compatible')
    wrapper.unmount()
  })

  it('列表里没有 OpenAI Compatible 时保持不选，不随便挑一个', async () => {
    const wrapper = await openForm({ adapterList: [anthropic, ollama] })
    expect(selected(wrapper)).toBe('')
    wrapper.unmount()
  })

  it('默认值只补一次：用户改选别的适配器后不会被改回去', async () => {
    const wrapper = await openForm()
    const state = (
      wrapper.vm.$ as unknown as { setupState: { formData: { adapter_type: string } } }
    ).setupState
    state.formData.adapter_type = 'anthropic'
    await flushPromises()
    // 列表刷新（比如重新拉取）不该把选择重置
    await wrapper.setProps({ adapterList: [ollama, openai, anthropic] })
    await flushPromises()
    expect(selected(wrapper)).toBe('anthropic')
    wrapper.unmount()
  })

  it('编辑时保持供应商原有的适配器', async () => {
    const wrapper = await openForm({ isEdit: true, provider })
    expect(selected(wrapper)).toBe('anthropic')
    wrapper.unmount()
  })

  it('关闭后重新打开新建：恢复成默认值，不沿用上一次的选择', async () => {
    const wrapper = await openForm()
    const state = (
      wrapper.vm.$ as unknown as { setupState: { formData: { adapter_type: string } } }
    ).setupState
    state.formData.adapter_type = 'ollama'
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    expect(selected(wrapper)).toBe('openai_compatible')
    wrapper.unmount()
  })
})
