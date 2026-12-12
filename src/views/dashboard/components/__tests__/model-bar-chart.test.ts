import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ArcoVue, { RadioGroup } from '@arco-design/web-vue'
import i18n from '@/locale'
import ModelBarChart from '../model-bar-chart.vue'
import type { ModelDistribution } from '@/types'

// Stub the ECharts wrapper: option assertions go through its props.
const ChartStub = {
  name: 'Chart',
  props: { option: { type: Object, required: true } },
  template: '<div class="chart-stub" />',
}

function mountChart(props: Record<string, unknown> = {}) {
  return mount(ModelBarChart, {
    props: { data: models(3), currency: 'CNY', ...props },
    global: { plugins: [i18n, ArcoVue], stubs: { Chart: ChartStub } },
  })
}

function option(wrapper: ReturnType<typeof mountChart>) {
  return wrapper.findComponent({ name: 'Chart' }).props('option') as {
    yAxis: { data: string[] }
    tooltip: { formatter: (params: { dataIndex: number }) => string }
    series: {
      data: { name: string; value: number; itemStyle: { color: string } }[]
      label: { formatter: (p: { value?: number | string }) => string }
    }[]
  }
}

async function switchTab(wrapper: ReturnType<typeof mountChart>, value: string) {
  wrapper.findComponent(RadioGroup).vm.$emit('update:modelValue', value)
  await nextTick()
}

/** n models whose request count (and token/cost) decreases with index. */
function models(n: number): ModelDistribution[] {
  return Array.from({ length: n }, (_, i) => ({
    model: `model-${String(n - i).padStart(2, '0')}`,
    count: (n - i) * 10,
    tokens: (n - i) * 100,
    cost: (n - i) / 10,
  }))
}

describe('model-bar-chart tabs', () => {
  it('renders three metric tabs and keeps the metric across prop changes', async () => {
    const wrapper = mountChart()
    expect(wrapper.findAll('.arco-radio-button')).toHaveLength(3)
    await switchTab(wrapper, 'tokens')
    await wrapper.setProps({ data: models(5) })
    // values follow the tokens field and re-rank with the new data
    expect(option(wrapper).series[0].data.map((d) => d.value)).toEqual([500, 400, 300, 200, 100])
  })
})

describe('model-bar-chart rows', () => {
  it('sorts by the active metric desc and colors bars with modelColor', () => {
    const data = option(mountChart({ data: models(3) }))
    expect(data.yAxis.data).toEqual(['model-03', 'model-02', 'model-01'])
    expect(data.series[0].data.map((d) => d.value)).toEqual([30, 20, 10])
    for (const d of data.series[0].data) {
      expect(d.itemStyle.color).toMatch(/^#/)
      expect(d.itemStyle.color).not.toBe('#86909c')
    }
  })

  it('aggregates models beyond Top-10 into a neutral "other" bucket', () => {
    const opt = option(mountChart({ data: models(12) }))
    expect(opt.yAxis.data).toHaveLength(11)
    const other = opt.series[0].data[10]
    expect(other.name).toBe(i18n.global.t('dashboard.models.other'))
    expect(other.value).toBe(10 + 20) // models 11 and 12 by requests
    expect(other.itemStyle.color).toBe('#86909c')
  })

  it('remaps ""/"-" model names to the unknown-model label and suppresses their drill', () => {
    const data: ModelDistribution[] = [
      { model: 'gpt-x', count: 30, tokens: 0, cost: 0 },
      { model: '-', count: 50, tokens: 0, cost: 0 },
      { model: '', count: 40, tokens: 0, cost: 0 },
    ]
    const wrapper = mountChart({ data })
    const unknown = i18n.global.t('dashboard.unknownModel')
    expect(option(wrapper).yAxis.data).toEqual([unknown, unknown, 'gpt-x'])
    const chart = wrapper.findComponent({ name: 'Chart' })
    chart.vm.$emit('chartClick', { componentType: 'series', dataIndex: 0 })
    chart.vm.$emit('chartClick', { componentType: 'series', dataIndex: 1 })
    expect(wrapper.emitted('drill')).toBeUndefined()
    chart.vm.$emit('chartClick', { componentType: 'series', dataIndex: 2 })
    expect(wrapper.emitted('drill')).toEqual([['gpt-x']])
  })

  it('request labels use the compact formatter', () => {
    const opt = option(mountChart())
    expect(opt.series[0].label.formatter({ value: 1_234_567 })).toBe('1.2M')
  })
})

describe('model-bar-chart tooltip share', () => {
  it('computes the share against the full distribution total (12 models), not just drawn rows', () => {
    const opt = option(mountChart({ data: models(12) }))
    // other bucket = 30 requests, full total = 780 → 3.8%
    const text = opt.tooltip.formatter({ dataIndex: 10 })
    expect(text).toContain(`${i18n.global.t('dashboard.proportion')}: 3.8%`)
  })

  it('zero-total data renders no share line (divide-by-zero guard)', () => {
    const data = models(2).map((m) => ({ ...m, count: 0, tokens: 0, cost: 0 }))
    const text = option(mountChart({ data })).tooltip.formatter({ dataIndex: 0 })
    expect(text).not.toContain('NaN')
    expect(text).not.toContain(i18n.global.t('dashboard.proportion'))
  })
})

describe('model-bar-chart drill', () => {
  it('series click emits drill with the model name', () => {
    const wrapper = mountChart({ data: models(3) })
    wrapper
      .findComponent({ name: 'Chart' })
      .vm.$emit('chartClick', { componentType: 'series', dataIndex: 1 })
    expect(wrapper.emitted('drill')).toEqual([['model-02']])
  })

  it('non-series clicks and the "other" bucket do not emit', () => {
    const wrapper = mountChart({ data: models(12) })
    const chart = wrapper.findComponent({ name: 'Chart' })
    chart.vm.$emit('chartClick', { componentType: 'markPoint', dataIndex: 0 })
    chart.vm.$emit('chartClick', { componentType: 'series', dataIndex: 10 })
    expect(wrapper.emitted('drill')).toBeUndefined()
  })
})

describe('model-bar-chart empty state', () => {
  it('renders EmptyState instead of the chart when data is empty', () => {
    const wrapper = mountChart({ data: [] })
    expect(wrapper.findComponent({ name: 'Chart' }).exists()).toBe(false)
    expect(wrapper.find('.empty-state').exists()).toBe(true)
  })
})
