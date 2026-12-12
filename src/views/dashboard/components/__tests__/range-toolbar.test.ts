import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ArcoVue, { Message } from '@arco-design/web-vue'
import dayjs from 'dayjs'
import i18n from '@/locale'
import RangeToolbar from '../range-toolbar.vue'

// Mock away only Message.warning: the component imports it for the >90d toast
vi.mock('@arco-design/web-vue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-vue')>()
  return {
    ...actual,
    Message: { ...actual.Message, warning: vi.fn() },
  }
})

const warn = vi.mocked(Message.warning)

const CUSTOM_7D = { type: 'custom', start: '2026-10-01', end: '2026-10-07' } as const

function mountToolbar(props: Record<string, unknown> = {}) {
  return mount(RangeToolbar, {
    props: { mode: { type: 'preset', preset: '7d' }, compare: false, ...props },
    global: { plugins: [i18n, ArcoVue] },
  })
}

/** Drive the controlled a-range-picker through its @change contract. */
function pickRange(wrapper: ReturnType<typeof mountToolbar>, start: string, end: string) {
  wrapper
    .findComponent({ name: 'RangePicker' })
    .vm.$emit('change', [dayjs(start).toDate(), dayjs(end).toDate()])
}

beforeEach(() => {
  warn.mockClear()
})

describe('range-toolbar custom range validation', () => {
  it('span > 90 days → no update:mode emit, Message.warning called', () => {
    const wrapper = mountToolbar()
    // 2026-01-01 → 2026-04-01 = 91 days inclusive
    pickRange(wrapper, '2026-01-01', '2026-04-01')
    expect(wrapper.emitted('update:mode')).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('90')
  })

  it('reversed range (end < start) → silently ignored', () => {
    const wrapper = mountToolbar()
    pickRange(wrapper, '2026-10-07', '2026-10-01')
    expect(wrapper.emitted('update:mode')).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('valid range → emits update:mode custom', () => {
    const wrapper = mountToolbar()
    pickRange(wrapper, '2026-10-01', '2026-10-07')
    expect(wrapper.emitted('update:mode')).toEqual([
      [{ type: 'custom', start: '2026-10-01', end: '2026-10-07' }],
    ])
  })

  it('clear (change → undefined) keeps custom mode intact and usable', () => {
    const wrapper = mountToolbar({ mode: { ...CUSTOM_7D } })
    wrapper.findComponent({ name: 'RangePicker' }).vm.$emit('change', undefined)
    expect(wrapper.emitted('update:mode')).toBeUndefined()
    // Still functional afterwards
    pickRange(wrapper, '2026-11-01', '2026-11-03')
    expect(wrapper.emitted('update:mode')).toEqual([
      [{ type: 'custom', start: '2026-11-01', end: '2026-11-03' }],
    ])
  })
})

describe('range-toolbar preset selection', () => {
  it('radio-group change → emits update:mode preset', () => {
    const wrapper = mountToolbar()
    wrapper.findComponent({ name: 'RadioGroup' }).vm.$emit('change', '30d')
    expect(wrapper.emitted('update:mode')).toEqual([[{ type: 'preset', preset: '30d' }]])
  })
})
