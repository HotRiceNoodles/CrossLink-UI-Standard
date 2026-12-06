import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import ModelForm, {
  TIER_KEYS,
  TOOL_KEYS,
  availableKeys,
  adapterServesResponses,
} from '../model-form.vue'

// 回归背景：设置页能力卡片删除时误删了 systemApi.gatewayCapabilities，
// 模型表单「允许转发的扩展参数」选项清空、只剩提示文字。本测试钉住这条链路。

vi.mock('@/api/system', () => ({
  systemApi: {
    gatewayCapabilities: vi.fn(async () => ({
      data: {
        beta_tokens: ['context-1m-2025-08-07'],
        dialect_params: [
          'enable_thinking',
          'output_config',
          'reasoning_effort',
          'prompt_cache_key',
        ],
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
    expect(text).toContain('reasoning_effort')
    expect(text).toContain('prompt_cache_key')
    // output_config 已默认转发(2026-12-06):不再作为门控选项提供
    expect(text).not.toContain('output_config')
    expect(checkboxes.length).toBe(3)
    // 抽屉传送门挂在 body 下，happy-dom 的 document 跨测试共享 —— 必须 unmount 清场
    wrapper.unmount()
  })

  it('档位/工具计价键为下拉选择（非自由文本），目录与去重正确', async () => {
    const wrapper = mountForm()
    await flushPromises()

    const header = document.body.querySelector('.ext-collapse .arco-collapse-item-header')
    header?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    // 两个 kv-editor 各点一次「添加」（初始无行，每个编辑器里的按钮即添加），出现的是 a-select
    const editors = [...document.body.querySelectorAll('.kv-editor')]
    expect(editors.length).toBe(2)
    editors.forEach((e) => (e.querySelector('button') as HTMLElement | null)?.click())
    await flushPromises()
    expect(document.body.querySelectorAll('.kv-editor .arco-select-view').length).toBe(2)

    // 去重：某行已选 priority 后，其他行目录里不再出现 priority；自身行保留
    const rows = [
      { key: 'priority', value: 1.5 },
      { key: '', value: undefined },
    ]
    expect(availableKeys(rows, undefined, TIER_KEYS)).not.toContain('priority')
    expect(availableKeys(rows, 'priority', TIER_KEYS)).toContain('priority')
    // 自定义键（不在目录）不受去重影响
    expect(availableKeys([{ key: 'my_custom_tool' }], undefined, TOOL_KEYS)).toContain('mcp')
    wrapper.unmount()
  })

  it('supports_responses 开关随供应商适配器能力启停（后端 AdapterServesResponses 镜像）', async () => {
    // 单元规则：目录与协议判定
    const adapters = [
      {
        type: 'openai_compatible',
        capabilities: ['chat', 'stream', 'responses'],
        extra_fields: [],
      },
      { type: 'anthropic', capabilities: ['chat', 'stream'], extra_fields: [] },
      { type: 'azure_openai', capabilities: ['chat'], extra_fields: [] },
      { type: 'shell', capabilities: ['chat'], extra_fields: [{ name: 'api_protocol' }] },
    ]
    expect(adapterServesResponses('openai_compatible', {}, adapters)).toBe(true)
    expect(adapterServesResponses('anthropic', {}, adapters)).toBe(false)
    expect(adapterServesResponses('azure_openai', {}, adapters)).toBe(false)
    // 协议开关：openai 模式可、anthropic 模式不可
    expect(adapterServesResponses('shell', { api_protocol: 'openai' }, adapters)).toBe(true)
    expect(adapterServesResponses('shell', { api_protocol: 'anthropic' }, adapters)).toBe(false)
    // 未注册类型（企业 overlay 壳）：放行，运行时双门裁决
    expect(adapterServesResponses('enterprise_shell', {}, adapters)).toBe(true)

    // 集成：anthropic 供应商 → 开关禁用；openai_compatible → 可用
    const wrapper = mount(ModelForm, {
      props: {
        visible: true,
        isEdit: false,
        defaultProviderId: 1,
        providerList: [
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
        ],
        adapterList: [
          {
            type: 'anthropic',
            display_name: 'Anthropic',
            description: '',
            needs_base_url: true,
            needs_api_key: true,
            base_url_default: '',
            protocol_base_urls: {},
            capabilities: ['chat', 'stream'],
            extra_fields: [],
            minimum_tier: '',
          },
        ],
      },
      global: { plugins: [i18n, ArcoVue] },
    })
    await flushPromises()
    // 表单里唯一的 a-switch 是 supports_responses：anthropic 供应商下应禁用，
    // 辅助文案切换为「不能承载」说明
    const sw = document.body.querySelector('button.arco-switch') as HTMLButtonElement | null
    expect(sw).toBeTruthy()
    expect(sw?.disabled).toBe(true)
    expect(document.body.querySelector('.supports-responses-helper')?.textContent).toContain(
      'OpenAI-compatible',
    )
    wrapper.unmount()
  })
})
