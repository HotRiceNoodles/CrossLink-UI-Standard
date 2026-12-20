import { describe, expect, it, vi } from 'vitest'
import { nextTick, watch } from 'vue'
import dayjs from 'dayjs'

vi.mock('@arco-design/web-vue', () => ({
  Message: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}))
vi.mock('@/api/usage', () => ({ usageApi: {} }))

import { useUsageData } from '../use-usage-data'

const fmt = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')

describe('useUsageData time range', () => {
  it('exposes the selected preset as a writable range bound to the radio group', () => {
    const data = useUsageData(() => 'fail')
    expect(data.range.value).toBe('7d')
    expect(data.days.value).toBe(7)

    data.range.value = '30d'
    expect(data.range.value).toBe('30d')
    expect(data.days.value).toBe(30)
    expect(data.dateBounds.value).toEqual({
      start_date: fmt(dayjs().subtract(29, 'day')),
      end_date: fmt(dayjs()),
    })
  })

  it('notifies the page when the preset changes', async () => {
    const data = useUsageData(() => 'fail')
    const onChange = vi.fn()
    const stop = watch(data.range, onChange)

    data.range.value = '90d'
    await nextTick()
    expect(onChange).toHaveBeenCalledTimes(1)

    data.range.value = '90d'
    await nextTick()
    expect(onChange).toHaveBeenCalledTimes(1)
    stop()
  })

  it('resets to the default preset without throwing', () => {
    const data = useUsageData(() => 'fail')
    data.range.value = 'today'
    data.filter.model = 'gpt-x'

    expect(() => data.resetFilter()).not.toThrow()
    expect(data.range.value).toBe('7d')
    expect(data.filter.model).toBeUndefined()
  })
})
