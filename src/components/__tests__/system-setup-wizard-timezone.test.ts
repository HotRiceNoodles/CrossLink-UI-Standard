import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import SystemSetupWizard from '@/components/system-setup-wizard.vue'
import TimezoneSelect from '@/components/timezone-select.vue'
import { listTimezones } from '@/utils/timezone'

// 回归背景：向导的时区输入框预填浏览器时区，下拉按输入做子串过滤，
// 结果只剩 Asia/Shanghai 一个选项——界面上实际选不了别的时区。

async function openWizard() {
  // 向导靠 visible 的变化初始化表单：先关后开
  const wrapper = mount(SystemSetupWizard, {
    props: { visible: false },
    global: { plugins: [i18n, ArcoVue, createPinia()] },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

describe('system-setup-wizard 时区选择', () => {
  it('第一步用的是公共时区选择器，候选是全部时区', async () => {
    const wrapper = await openWizard()
    const timezoneSelect = wrapper.findComponent(TimezoneSelect)
    expect(timezoneSelect.exists()).toBe(true)
    expect(timezoneSelect.findComponent({ name: 'Select' }).props('options')).toHaveLength(
      listTimezones().length,
    )
    wrapper.unmount()
  })

  it('浏览器所在时区已预选', async () => {
    const wrapper = await openWizard()
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(wrapper.findComponent(TimezoneSelect).props('modelValue')).toBe(detected)
    wrapper.unmount()
  })
})
