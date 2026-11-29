import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ArcoVue, { Select } from '@arco-design/web-vue'
import i18n from '@/locale'
import AdapterExtraFields, { evalShowWhen } from '../adapter-extra-fields.vue'
import type { AdapterField } from '@/types'

// 复刻后端 anthropic 适配器注册的 extra_fields（anthropic.go init）
const anthropicFields: AdapterField[] = [
  {
    name: 'api_version',
    label: 'API Version',
    type: 'select',
    required: false,
    placeholder: '',
    default_value: '2023-06-01',
    options: [
      { label: '2023-06-01（兼容端点请用此版）', value: '2023-06-01' },
      { label: '2026-10-21（仅官方 API）', value: '2026-10-21' },
    ],
    secret: false,
  },
  {
    name: 'sampling_policy',
    label: 'Sampling 策略',
    type: 'select',
    required: false,
    placeholder: '',
    default_value: 'official',
    options: [
      { label: 'official', value: 'official' },
      { label: 'pass', value: 'pass' },
    ],
    secret: false,
    show_when: 'api_version=2026-10-21',
  },
  {
    name: 'http_timeout_seconds',
    label: 'HTTP 超时（秒）',
    type: 'number',
    required: false,
    placeholder: '300',
    default_value: '300',
    secret: false,
  },
  {
    name: 'record',
    label: '录制响应',
    type: 'switch',
    required: false,
    placeholder: '',
    default_value: 'false',
    secret: false,
  },
]

function mountFields(fields: AdapterField[], modelValue: Record<string, unknown>) {
  return mount(AdapterExtraFields, {
    props: {
      fields,
      modelValue,
      'onUpdate:modelValue': (v: Record<string, unknown>) => {
        // 让 v-model 语义在测试里闭环
        wrapperProps.modelValue = v
      },
    },
    global: { plugins: [i18n, ArcoVue] },
  })
}

// mount 之前就要有引用，包一层
let wrapperProps: { modelValue: Record<string, unknown> }

describe('evalShowWhen', () => {
  it('无条件时显示', () => {
    expect(evalShowWhen(undefined, {})).toBe(true)
    expect(evalShowWhen('', {})).toBe(true)
  })
  it('无法解析时保守显示', () => {
    expect(evalShowWhen('garbage', {})).toBe(true)
  })
  it('按 key=value 命中/未命中', () => {
    expect(evalShowWhen('api_version=2026-10-21', { api_version: '2026-10-21' })).toBe(true)
    expect(evalShowWhen('api_version=2026-10-21', { api_version: '2023-06-01' })).toBe(false)
    expect(evalShowWhen('api_version=2026-10-21', {})).toBe(false)
  })
})

describe('AdapterExtraFields', () => {
  it('渲染 select 选项并播种默认值', async () => {
    wrapperProps = { modelValue: {} }
    const wrapper = mountFields(anthropicFields, wrapperProps.modelValue)
    await nextTick()
    // 默认值播种：api_version / http_timeout_seconds / record
    expect(wrapperProps.modelValue.api_version).toBe('2023-06-01')
    expect(wrapperProps.modelValue.http_timeout_seconds).toBe(300)
    expect(wrapperProps.modelValue.record).toBe(false)
    // sampling_policy 被 show_when 隐藏，不播种
    expect(wrapperProps.modelValue.sampling_policy).toBeUndefined()
  })

  it('show_when 命中后浮现，隐藏时键被剔除', async () => {
    wrapperProps = { modelValue: { api_version: '2026-10-21', sampling_policy: 'pass' } }
    const wrapper = mountFields(anthropicFields, wrapperProps.modelValue)
    await nextTick()
    expect(wrapper.text()).toContain('Sampling')
    expect(wrapperProps.modelValue.sampling_policy).toBe('pass')

    // 切回 2023-06-01：字段隐藏且键从 modelValue 剔除
    await wrapper.setProps({
      modelValue: { ...wrapperProps.modelValue, api_version: '2023-06-01' },
    })
    await nextTick()
    expect(wrapperProps.modelValue.sampling_policy).toBeUndefined()
  })

  it('非组件管理的键原样透传', async () => {
    wrapperProps = { modelValue: { poll_interval_ms: 1000 } }
    mountFields(anthropicFields, wrapperProps.modelValue)
    await nextTick()
    expect(wrapperProps.modelValue.poll_interval_ms).toBe(1000)
  })

  it('secret 字段的打码值不进 payload，回显为空', async () => {
    const fields: AdapterField[] = [
      {
        name: 'client_secret',
        label: 'Client Secret',
        type: 'password',
        required: false,
        placeholder: '',
        default_value: '',
        secret: true,
      },
    ]
    wrapperProps = { modelValue: { client_secret: '***' } }
    const wrapper = mountFields(fields, wrapperProps.modelValue)
    await nextTick()
    // "***" 被剔除且不播种默认值
    expect(wrapperProps.modelValue.client_secret).toBeUndefined()
    const input = wrapper.find('input')
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('清空 select 后不被默认值回填', async () => {
    wrapperProps = { modelValue: {} }
    const wrapper = mountFields(anthropicFields, wrapperProps.modelValue)
    await nextTick()
    const selects = wrapper.findAllComponents(Select)
    expect(selects.length).toBeGreaterThan(0)
    // 模拟用户清空 api_version（emit change = undefined）
    await selects[0].vm.$emit('change', undefined)
    await nextTick()
    expect(wrapperProps.modelValue.api_version).toBeUndefined()
  })
})
