import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { EChartsOption } from 'echarts'
import type { ECElementEvent } from 'echarts/core'
import Chart from '../index.vue'

const { fakeInstance, clickHandlers } = vi.hoisted(() => {
  const clickHandlers: Record<string, (params: unknown) => void> = {}
  const fakeInstance = {
    setOption: vi.fn(),
    on: vi.fn((event: string, handler: (params: unknown) => void) => {
      clickHandlers[event] = handler
    }),
    resize: vi.fn(),
    dispose: vi.fn(),
  }
  return { fakeInstance, clickHandlers }
})

vi.mock('echarts/core', () => ({
  init: vi.fn(() => fakeInstance),
  use: vi.fn(),
}))

describe('Chart', () => {
  it('registers a click handler and forwards its payload as chartClick', async () => {
    const wrapper = mount(Chart, {
      props: { option: {} as EChartsOption },
    })
    await nextTick()

    expect(fakeInstance.on).toHaveBeenCalledWith('click', expect.any(Function))
    expect(clickHandlers.click).toBeTypeOf('function')

    const payload = {
      type: 'click',
      name: 'series-1',
      value: 42,
    } as unknown as ECElementEvent
    clickHandlers.click(payload)

    expect(wrapper.emitted('chartClick')).toStrictEqual([[payload]])

    wrapper.unmount()
  })
})
