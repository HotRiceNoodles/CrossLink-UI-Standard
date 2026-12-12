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
    series: { data: { name: string; value: number; itemStyle: { color: string } }[] }[]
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
