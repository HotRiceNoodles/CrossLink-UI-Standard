import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ArcoVue, { type SelectOptionData } from '@arco-design/web-vue'
import i18n from '@/locale'
import TimezoneSelect from '../timezone-select.vue'
import { listTimezones } from '@/utils/timezone'

// 统计时区的下拉选择器：首装向导和「配置统计时区」弹窗共用。

type Filter = (input: string, option: SelectOptionData) => boolean

function mountSelect(modelValue = '') {
  return mount(TimezoneSelect, {
    props: { modelValue },
    global: { plugins: [i18n, ArcoVue] },
  })
}

describe('timezone-select', () => {
  it('列出全部候选时区，而不是被当前值过滤到只剩一个', () => {
    const wrapper = mountSelect('Asia/Shanghai')
    const select = wrapper.findComponent({ name: 'Select' })
    expect(select.props('options')).toHaveLength(listTimezones().length)
    expect(select.props('options').length).toBeGreaterThan(400)
    wrapper.unmount()
  })

  it('浏览器所在时区排在最前并带置顶标记', () => {
    const wrapper = mountSelect()
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
    const [first] = wrapper.findComponent({ name: 'Select' }).props('options') as {
      value: string
      pinned: boolean
    }[]
    expect(first).toMatchObject({ value: detected, pinned: true })
    wrapper.unmount()
  })

  it('把选中值透传给下拉', () => {
    const wrapper = mountSelect('Europe/Paris')
    expect(wrapper.findComponent({ name: 'Select' }).props('modelValue')).toBe('Europe/Paris')
    wrapper.unmount()
  })

  it('搜索同时覆盖时区名、城市和 UTC 偏移', () => {
    const wrapper = mountSelect()
    const select = wrapper.findComponent({ name: 'Select' })
    const options = select.props('options') as SelectOptionData[]
    const filter = select.props('filterOption') as Filter
    const hit = (keyword: string) => options.filter((o) => filter(keyword, o)).map((o) => o.value)

    expect(hit('  ')).toHaveLength(options.length)
    expect(hit('tokyo')).toEqual(['Asia/Tokyo'])
    expect(hit('NEW YORK')).toEqual(['America/New_York'])
    expect(hit('Europe/')).toContain('Europe/Paris')
    expect(hit('utc+8')).toContain('Asia/Shanghai')
    expect(hit('mars')).toEqual([])
    wrapper.unmount()
  })
})
