import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { setupApi } from '@/api/setup'
import StatsTimezoneDialog from '../stats-timezone-dialog.vue'
import TimezoneSelect from '../timezone-select.vue'

vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn(async () => ({ data: null })) } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))
vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

type DialogState = { save: () => Promise<void>; timezone: string; submitError: string }

async function openDialog() {
  // 弹窗靠 visible 的变化初始化：先关后开
  const wrapper = mount(StatsTimezoneDialog, {
    props: { visible: false },
    global: { plugins: [i18n, ArcoVue] },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

describe('stats-timezone-dialog', () => {
  beforeEach(() => {
    vi.mocked(setupApi.apply).mockReset()
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: { stats_timezone: 'Asia/Tokyo' }, restart_recommended: false },
    })
  })

  it('打开时默认选中浏览器所在时区', async () => {
    const wrapper = await openDialog()
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(wrapper.findComponent(TimezoneSelect).props('modelValue')).toBe(detected)
    wrapper.unmount()
  })

  it('保存提交所选时区，并通知父组件刷新', async () => {
    const wrapper = await openDialog()
    const state = (wrapper.vm.$ as unknown as { setupState: DialogState }).setupState
    state.timezone = 'Asia/Tokyo'
    await state.save()
    await flushPromises()

    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    expect(vi.mocked(setupApi.apply).mock.calls[0][0].timezone).toBe('Asia/Tokyo')
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    wrapper.unmount()
  })

  it('保存失败时留在弹窗里并显示后端的错误信息', async () => {
    vi.mocked(setupApi.apply).mockRejectedValue({
      response: { data: { error: 'timezone must be a valid IANA name' } },
    })
    const wrapper = await openDialog()
    const state = (wrapper.vm.$ as unknown as { setupState: DialogState }).setupState
    await state.save()
    await flushPromises()

    expect(state.submitError).toBe('timezone must be a valid IANA name')
    expect(wrapper.emitted('saved')).toBeUndefined()
    expect(document.body.textContent).toContain('timezone must be a valid IANA name')
    wrapper.unmount()
  })
})
