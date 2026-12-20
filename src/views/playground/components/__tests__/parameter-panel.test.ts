import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import ParameterPanel from '../parameter-panel.vue'
import type { ProviderModel } from '@/types'

// 锁定 Arco 组件 → 行内处理函数 → emit 这一层的取值：
// 下拉字符串原样透出、清空（undefined）按空串；数字框清空仍是 undefined；开关只发布尔。

function baseProps() {
  return {
    mode: 'chat' as const,
    modelList: [] as ProviderModel[],
    selectedModel: '',
    chatParams: { systemPrompt: '', temperature: 0.7, topP: 1, maxTokens: 1024 },
    imageParams: { size: '', quality: '', n: 1 },
    ttsParams: { voice: 'alloy', speed: 1, format: 'mp3' },
    sttParams: { language: '' },
    videoParams: { aspectRatio: '16:9', duration: 5 },
    respParams: { instructions: '', maxTokens: 1024, stream: true },
    useStreaming: true,
    collapsed: false,
    streaming: false,
  }
}

function mountPanel(props: Record<string, unknown> = {}) {
  return mount(ParameterPanel, {
    global: { plugins: [ArcoVue, i18n] },
    props: { ...baseProps(), ...props },
  })
}

const ev = new Event('change')

describe('parameter-panel: Arco 事件 → emit', () => {
  it('模型下拉：change 的字符串原样透到 update:selectedModel', () => {
    const wrapper = mountPanel({ mode: 'chat' })
    wrapper.findComponent({ name: 'Select' }).vm.$emit('change', 'gpt-4o')
    expect(wrapper.emitted('update:selectedModel')).toEqual([['gpt-4o']])
  })

  it('allow-clear 下拉：清空（undefined）按空串发出，字符串原样', () => {
    const wrapper = mountPanel({ mode: 'image' })
    // 第 0 个是模型下拉，之后依次是 size / quality
    const selects = wrapper.findAllComponents({ name: 'Select' })
    selects[1].vm.$emit('change', undefined)
    selects[1].vm.$emit('change', '1024x1024')
    expect(wrapper.emitted('imageParamChange')).toEqual([
      ['size', ''],
      ['size', '1024x1024'],
    ])
  })

  it('数字输入框：数值原样透出，清空仍是 undefined', () => {
    const wrapper = mountPanel({ mode: 'chat' })
    const temperature = wrapper.findAllComponents({ name: 'InputNumber' })[0]
    temperature.vm.$emit('change', 0.5, ev)
    temperature.vm.$emit('change', undefined, ev)
    expect(wrapper.emitted('paramChange')).toEqual([
      ['temperature', 0.5],
      ['temperature', undefined],
    ])
  })

  it('滑块：数值原样透出', () => {
    const wrapper = mountPanel({ mode: 'chat' })
    wrapper.findAllComponents({ name: 'Slider' })[1].vm.$emit('change', 0.25)
    expect(wrapper.emitted('paramChange')).toEqual([['topP', 0.25]])
  })

  it('开关：只发布尔', () => {
    const wrapper = mountPanel({ mode: 'chat' })
    const sw = wrapper.findComponent({ name: 'Switch' })
    sw.vm.$emit('change', false, ev)
    sw.vm.$emit('change', true, ev)
    expect(wrapper.emitted('update:useStreaming')).toEqual([[false], [true]])
  })
})
