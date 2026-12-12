import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ArcoVue, { RadioGroup } from '@arco-design/web-vue'
import i18n from '@/locale'
import TrendChart from '../trend-chart.vue'
import type { DailyTrend } from '@/types'

// Stub the ECharts wrapper: option assertions go through its props.
const ChartStub = {
  name: 'Chart',
  props: { option: { type: Object, required: true } },
  template: '<div class="chart-stub" />',
}

function mountChart(props: Record<string, unknown> = {}) {
  return mount(TrendChart, {
    props: {
      daily: days(3),
      prevDaily: [],
      latency: null,
      currency: 'CNY',
      pro: false,
      ...props,
    },
    global: { plugins: [i18n, ArcoVue], stubs: { Chart: ChartStub } },
  })
}

interface SeriesLike {
  data: (number | null)[]
  lineStyle?: { type?: string }
  markPoint?: { data: { coord: number[] }[] }
}

interface OptionLike {
  xAxis: { data: string[] }
  series: SeriesLike[]
  dataZoom: { type: string }[]
}

function option(wrapper: ReturnType<typeof mountChart>) {
  return wrapper.findComponent({ name: 'Chart' }).props('option') as OptionLike
}

/** n days of base traffic; `overrides(i)` patches per-day fields. */
function days(n: number, overrides: (i: number) => Partial<DailyTrend> = () => ({})): DailyTrend[] {
  return Array.from({ length: n }, (_, i) => ({
    date: `2025-12-${String(i + 1).padStart(2, '0')}`,
    count: 100,
    tokens: 1000,
    cost: 2,
    ...overrides(i),
  }))
}

async function switchTab(wrapper: ReturnType<typeof mountChart>, value: string) {
  wrapper.findComponent(RadioGroup).vm.$emit('update:modelValue', value)
  await nextTick()
}

describe('trend-chart tabs', () => {
  it('non-pro renders 4 tabs, pro renders 5 (latency gated)', () => {
    expect(mountChart({ pro: false }).findAll('.arco-radio-button')).toHaveLength(4)
    expect(mountChart({ pro: true }).findAll('.arco-radio-button')).toHaveLength(5)
  })

  it('tab state is not reset when props change (range switch keeps metric)', async () => {
    const wrapper = mountChart({ pro: false })
    await switchTab(wrapper, 'tokens')
    await wrapper.setProps({ daily: days(5) })
    expect(option(wrapper).series[0].data).toEqual([1000, 1000, 1000, 1000, 1000])
  })
})

describe('trend-chart option construction', () => {
  it('default tab maps daily → requests with MM/DD labels', () => {
    const opt = option(mountChart({ daily: days(2) }))
    // dayjs local-time parsing: a date-only '2025-12-01' must not shift a day in UTC-negative zones
    expect(opt.xAxis.data).toEqual(['12/01', '12/02'])
    expect(opt.series).toHaveLength(1)
    expect(opt.series[0].data).toEqual([100, 100])
    // 2 days → inside zoom, not the slider
    expect(opt.dataZoom).toEqual([{ type: 'inside' }])
  })

  it('>30 days → bottom slider dataZoom', () => {
    expect(option(mountChart({ daily: days(31) })).dataZoom).toEqual([
      { type: 'slider', height: 16, bottom: 8 },
    ])
  })

  it('prevDaily overlays as dashed series aligned by index, extra prev days dropped', () => {
    const opt = option(
      mountChart({
        daily: days(3),
        prevDaily: days(5, () => ({ count: 50 })),
      }),
    )
    expect(opt.series).toHaveLength(2)
    expect(opt.series[1]?.lineStyle?.type).toBe('dashed')
    expect(opt.series[1]?.data).toEqual([50, 50, 50])
  })

  it('errorRate tab: count=0 day is a null gap, >5% days get markPoints', async () => {
    const wrapper = mountChart({
      daily: days(3, (i) =>
        i === 0 ? { count: 0 } : i === 2 ? { count: 200, error_count_daily: 20 } : {},
      ),
    })
    await switchTab(wrapper, 'errorRate')
    const opt = option(wrapper)
    expect(opt.series[0]?.data).toEqual([null, 0, 10])
    const marks = opt.series[0]?.markPoint?.data ?? []
    expect(marks).toHaveLength(1)
    expect(marks[0]?.coord).toEqual([2, 10])
  })

  it('latency tab: two series from DataLens labels, no prev overlay', async () => {
    const wrapper = mountChart({
      pro: true,
      latency: { labels: ['a', 'b'], latency: [100, 200], ttft: [50, 60] },
    })
    await switchTab(wrapper, 'latency')
    const opt = option(wrapper)
    expect(opt.series).toHaveLength(2)
    expect(opt.series[0]?.data).toEqual([100, 200])
    expect(opt.series[1]?.data).toEqual([50, 60])
  })

  it('pro flips off while latency tab active → falls back to requests option', async () => {
    const wrapper = mountChart({
      pro: true,
      latency: { labels: ['a', 'b'], latency: [100, 200], ttft: [50, 60] },
    })
    await switchTab(wrapper, 'latency')
    await wrapper.setProps({ pro: false })
    expect(option(wrapper).series[0]?.data).toEqual([100, 100, 100])
    // drill also resolves to the fallback metric, not latency
    wrapper
      .findComponent({ name: 'Chart' })
      .vm.$emit('chartClick', { componentType: 'series', dataIndex: 0 })
    expect(wrapper.emitted('drill')).toEqual([[{ date: '2025-12-01', metric: 'requests' }]])
  })
})

describe('trend-chart drill emit', () => {
  it('series click emits drill with clicked date and active metric', async () => {
    const wrapper = mountChart({ daily: days(3) })
    wrapper
      .findComponent({ name: 'Chart' })
      .vm.$emit('chartClick', { componentType: 'series', dataIndex: 1 })
    expect(wrapper.emitted('drill')).toEqual([[{ date: '2025-12-02', metric: 'requests' }]])
  })

  it('latency tab and markPoint clicks do not emit', async () => {
    const wrapper = mountChart({
      pro: true,
      latency: { labels: ['a'], latency: [1], ttft: [1] },
    })
    await switchTab(wrapper, 'latency')
    const chart = wrapper.findComponent({ name: 'Chart' })
    chart.vm.$emit('chartClick', { componentType: 'series', dataIndex: 0 })
    chart.vm.$emit('chartClick', { componentType: 'markPoint', dataIndex: 0 })
    expect(wrapper.emitted('drill')).toBeUndefined()
  })
})
