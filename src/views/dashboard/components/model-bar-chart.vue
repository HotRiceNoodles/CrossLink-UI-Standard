<template>
  <a-card class="general-card">
    <template #title>
      <a-radio-group v-model="metric" type="button" size="small">
        <a-radio v-for="tab in tabs" :key="tab.value" :value="tab.value">
          {{ t(tab.labelKey) }}
        </a-radio>
      </a-radio-group>
    </template>
    <EmptyState v-if="!data.length" :desc="t('dashboard.noData')" />
    <Chart v-else :option="chartOption" height="360px" width="100%" @chart-click="onChartClick" />
  </a-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '@/components/chart/index.vue'
import EmptyState from '@/components/empty-state.vue'
import { getCurrencySymbol } from '@/utils/currency'
import { formatCost, formatTokensCompact } from '@/utils/format'
import type { EChartsOption } from 'echarts'
import type { ECElementEvent } from 'echarts/core'
import type { ModelDistribution } from '@/types'
import { modelColor } from '../composables/model-color'

type Metric = 'requests' | 'tokens' | 'cost'

const props = withDefaults(
  defineProps<{
    data: ModelDistribution[]
    currency?: string
  }>(),
  { currency: 'CNY' },
)

const emit = defineEmits<{
  drill: [modelName: string]
}>()

const { t } = useI18n()

const TOP_N = 10
// Neutral aggregate bucket — matches the compare-period gray used in trend-chart.
const OTHER_COLOR = '#86909c'

// Tab state survives prop changes (range switch keeps the active metric).
const metric = ref<Metric>('requests')

const tabs: { value: Metric; labelKey: string }[] = [
  { value: 'requests', labelKey: 'dashboard.models.byRequests' },
  { value: 'tokens', labelKey: 'dashboard.models.byTokens' },
  { value: 'cost', labelKey: 'dashboard.models.byCost' },
]

interface BarRow {
  name: string
  value: number
  /** Neutral aggregate bucket for models beyond Top-10. */
  isOther: boolean
  /** No drill target: "other" aggregate or a model-less traffic row. */
  noDrill: boolean
}

function metricValue(row: ModelDistribution): number {
  if (metric.value === 'tokens') return row.tokens
  if (metric.value === 'cost') return row.cost
  return row.count
}

/** Rows for the current metric, ranked desc: Top-10 + a neutral "other" bucket. */
const rows = computed<BarRow[]>(() => {
  const sorted = [...props.data].sort((a, b) => metricValue(b) - metricValue(a))
  const list: BarRow[] = sorted.slice(0, TOP_N).map((r) => {
    // Backend reports model-less traffic as '-' or '' (same remap as model-pie).
    const isUnknown = !r.model || r.model === '-'
    return {
      name: isUnknown ? t('dashboard.unknownModel') : r.model,
      value: metricValue(r),
      isOther: false,
      noDrill: isUnknown,
    }
  })
  const rest = sorted.slice(TOP_N)
  if (rest.length) {
    list.push({
      name: t('dashboard.models.other'),
      value: rest.reduce((sum, r) => sum + metricValue(r), 0),
      isOther: true,
      noDrill: true,
    })
  }
  return list
})

// Percentage denominator: the full passed-in distribution (backend limit=100),
// so the "other" bucket tooltip stays honest about the long tail.
const total = computed(() => props.data.reduce((sum, r) => sum + metricValue(r), 0))

const currencySymbol = computed(() => getCurrencySymbol(props.currency))

function formatValue(v: number): string {
  if (metric.value === 'cost') return `${currencySymbol.value}${formatCost(v)}`
  // Compact for requests too: full locale numbers on big traffic can collide
  // with the grid's right edge and get clipped.
  return formatTokensCompact(v)
}

function formatPct(v: number): string {
  if (!total.value) return '0%'
  return `${((v / total.value) * 100).toFixed(1)}%`
}

function tooltipFormatter(params: unknown): string {
  const { dataIndex } = params as { dataIndex: number }
  const row = rows.value[dataIndex]
  if (!row) return ''
  const lines = [`<strong>${row.name}</strong>`, `${formatValue(row.value)}`]
  if (total.value) lines.push(`${t('dashboard.proportion')}: ${formatPct(row.value)}`)
  return lines.join('<br/>')
}

function labelFormatter(p: unknown): string {
  return formatValue(Number((p as { value?: number | string }).value ?? 0))
}

const chartOption = computed<EChartsOption>(() => ({
  tooltip: {
    trigger: 'item',
    className: 'echarts-tooltip-diy',
    formatter: tooltipFormatter,
  },
  grid: { top: 8, right: 56, bottom: 8, left: 8, containLabel: true },
  xAxis: {
    type: 'value',
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: '#f2f3f5' } },
    axisLabel: {
      color: '#86909c',
      fontSize: 11,
      formatter: (v: number) => formatValue(v),
    },
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: rows.value.map((r) => r.name),
    axisLine: { lineStyle: { color: '#e5e6eb' } },
    axisTick: { show: false },
    // No formatter/slice: containLabel lets ECharts reserve room for the full
    // model name; the tooltip covers anything still clipped.
    axisLabel: { color: '#4e5969', fontSize: 12 },
  },
  series: [
    {
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { borderRadius: [0, 3, 3, 0] },
      label: {
        show: true,
        position: 'right',
        color: '#86909c',
        fontSize: 11,
        formatter: labelFormatter,
      },
      data: rows.value.map((r) => ({
        name: r.name,
        value: r.value,
        itemStyle: { color: r.isOther ? OTHER_COLOR : modelColor(r.name) },
      })),
    },
  ],
}))

function onChartClick(params: ECElementEvent) {
  if (params.componentType !== 'series') return
  const row = rows.value[params.dataIndex]
  // "Other" (aggregate) and remapped unknown-name rows have no drill target.
  if (!row || row.noDrill) return
  emit('drill', row.name)
}
</script>
