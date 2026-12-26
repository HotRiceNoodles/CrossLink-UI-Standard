import { describe, it, expect } from 'vitest'
import { PREFERRED_ADAPTERS, prioritizeAdapters } from '../adapter-order'

// 适配器列表由后端按类型名的字母序返回（anthropic、azure_openai、…、openai_compatible），
// 用得最多的两个排在首尾。界面上下拉把它们提到最前，其余保持后端顺序。

describe('prioritizeAdapters', () => {
  const backendOrder = [
    { type: 'anthropic' },
    { type: 'azure_openai' },
    { type: 'mock' },
    { type: 'ollama' },
    { type: 'openai_compatible' },
  ]

  it('OpenAI Compatible 第一，Anthropic 第二，其余保持后端顺序', () => {
    expect(prioritizeAdapters(backendOrder).map((a) => a.type)).toEqual([
      'openai_compatible',
      'anthropic',
      'azure_openai',
      'mock',
      'ollama',
    ])
  })

  it('默认的优先顺序就是这两个', () => {
    expect(PREFERRED_ADAPTERS).toEqual(['openai_compatible', 'anthropic'])
  })

  it('某个优先项后端没返回时直接跳过，不留下空位', () => {
    const list = [{ type: 'azure_openai' }, { type: 'openai_compatible' }]
    expect(prioritizeAdapters(list).map((a) => a.type)).toEqual([
      'openai_compatible',
      'azure_openai',
    ])
  })

  it('空列表返回空', () => {
    expect(prioritizeAdapters([])).toEqual([])
  })

  it('不修改传入的列表', () => {
    const list = [...backendOrder]
    prioritizeAdapters(list)
    expect(list.map((a) => a.type)).toEqual(backendOrder.map((a) => a.type))
  })

  it('保留每一项的其它字段', () => {
    const list = [
      { type: 'anthropic', display_name: 'Anthropic', needs_api_key: true },
      { type: 'openai_compatible', display_name: 'OpenAI 兼容', needs_api_key: true },
    ]
    expect(prioritizeAdapters(list)[0]).toEqual({
      type: 'openai_compatible',
      display_name: 'OpenAI 兼容',
      needs_api_key: true,
    })
  })
})
