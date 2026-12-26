import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import CurrencySelect from '../currency-select.vue'
import { COMMON_CURRENCIES } from '@/utils/currency'

// 结算币种首装写入后终身锁定：选择器不预选、不默认，候选覆盖常用币种并允许手输。

function mountSelect(props: Record<string, unknown> = {}) {
  return mount(CurrencySelect, {
    props: { modelValue: '', ...props },
    global: { plugins: [i18n, ArcoVue] },
  })
}

describe('currency-select', () => {
  it('候选是全部常用币种（加上建议币种），没有重复', () => {
    const wrapper = mountSelect()
    const options = wrapper.findComponent({ name: 'Select' }).props('options') as {
      value: string
    }[]
    expect(options.length).toBeGreaterThanOrEqual(COMMON_CURRENCIES.length)
    expect(new Set(options.map((o) => o.value)).size).toBe(options.length)
    wrapper.unmount()
  })

  it('不替用户做选择：没有传入值时选中值为空', () => {
    const wrapper = mountSelect()
    expect(wrapper.findComponent({ name: 'Select' }).props('modelValue')).toBe('')
    wrapper.unmount()
  })

  it('选中值原样透传，不改动已传入的币种', () => {
    const wrapper = mountSelect({ modelValue: 'EUR' })
    expect(wrapper.findComponent({ name: 'Select' }).props('modelValue')).toBe('EUR')
    wrapper.unmount()
  })

  it('允许手输列表之外的三位代码', () => {
    const wrapper = mountSelect()
    expect(wrapper.findComponent({ name: 'Select' }).props('allowCreate')).toBe(true)
    expect(wrapper.findComponent({ name: 'Select' }).props('allowSearch')).toBe(true)
    wrapper.unmount()
  })

  it('建议币种排在最前', () => {
    const wrapper = mountSelect()
    const [first, ...rest] = wrapper.findComponent({ name: 'Select' }).props('options') as {
      suggested: boolean
    }[]
    expect(first.suggested).toBe(true)
    expect(rest.some((o) => o.suggested)).toBe(false)
    wrapper.unmount()
  })
})
