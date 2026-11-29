import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import ModelForm from '../model-form.vue'

// 回归背景：设置页能力卡片删除时误删了 systemApi.gatewayCapabilities，
// 模型表单「允许转发的扩展参数」选项清空、只剩提示文字。本测试钉住这条链路。

vi.mock('@/api/system', () => ({
  systemApi: {
    gatewayCapabilities: vi.fn(async () => ({
      data: {
        beta_tokens: ['context-1m-2025-08-07'],
        dialect_params: ['enable_thinking', 'output_config', 'reasoning_effort'],
        anthropic_effort_versions: ['2026-10-21'],
      },
    })),
  },
}))

vi.mock('@/api/model', () => ({
  modelApi: { create: vi.fn(), update: vi.fn(), list: vi.fn(async () => ({ data: [] })) },
}))

const providers = [
  {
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
  },
]

function mountForm() {
  return mount(ModelForm, {
    props: { visible: true, isEdit: false, providerList: providers },
    global: { plugins: [i18n, ArcoVue] },
  })
}

describe('model-form extension params', () => {
  it('允许转发的扩展参数选项来自 /gateway/capabilities 的 dialect_params', async () => {
    const wrapper = mountForm()
    await flushPromises()

    // 折叠区默认收起：先点开「扩展参数与计价」（抽屉传送门挂在 body 下）
    const header = document.body.querySelector('.ext-collapse .arco-collapse-item-header')
    expect(header).toBeTruthy()
    header?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    const checkboxes = [...document.body.querySelectorAll('label.arco-checkbox')]
    const text = checkboxes.map((c) => c.textContent ?? '').join('|')
    expect(text).toContain('enable_thinking')
    expect(text).toContain('output_config')
    expect(text).toContain('reasoning_effort')
    expect(checkboxes.length).toBe(3)
  })
})
