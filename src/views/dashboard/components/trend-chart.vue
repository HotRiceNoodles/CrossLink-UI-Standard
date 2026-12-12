<template>
  <a-card class="general-card">
    <template #title>
      <div class="trend-head">
        <a-radio-group v-model="metric" type="button" size="small">
          <a-radio v-for="tab in tabs" :key="tab.value" :value="tab.value">
            {{ t(tab.labelKey) }}
          </a-radio>
        </a-radio-group>
      </div>
    </template>
    <EmptyState v-if="isEmpty" :desc="t('dashboard.noData')" />
    <Chart v-else :option="chartOption" height="320px" width="100%" @chart-click="onChartClick" />
  </a-card>
</template>

<script lang="ts">
export type TrendMetric = 'requests' | 'tokens' | 'cost' | 'errorRate' | 'latency'

/** Pro DataLens latency series; null = non-Pro or not loaded yet. */
export interface LatencySeries {
  labels: string[]
  latency: number[]
  ttft: number[]
}
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import Chart from '@/components/chart/index.vue'
import EmptyState from '@/components/empty-state.vue'
import { getCurrencySymbol } from '@/utils/currency'
import { formatCost, formatLatency, formatTokensCompact } from '@/utils/format'
import type { EChartsOption, LineSeriesOption } from 'echarts'
import type { ECElementEvent } from 'echarts/core'
import type { DailyTrend } from '@/types'

type DailyMetric = Exclude<TrendMetric, 'latency'>

const { t } = useI18n()

const props = withDefaults(
  defineProps<{
    daily: DailyTrend[]
    /** Compare period, aligned by day index; pass [] when compare is off. */
    prevDaily?: DailyTrend[]
    latency?: LatencySeries | null
    currency?: string
    /** Whether the latency tab is offered (Pro tier). */
    pro?: boolean
  }>(),
  { prevDaily: () => [], latency: null, currency: 'CNY', pro: false },
)

const emit = defineEmits<{
  drill: [payload: { date: string; metric: TrendMetric }]
}>()

const ANOMALY_RATE = 5
const PRIMARY = '#1D4ED8'
const DANGER = '#F53F3F'
const PREV = '#86909c'
const LATENCY_GREEN = '#00B42A'

// Tab state survives prop changes (e.g. range switch): the user keeps
// looking at the same metric.
const metric = ref<TrendMetric>('requests')

const tabs = computed(() => {
  const base = (['requests', 'tokens', 'cost', 'errorRate'] as const).map((value) => ({
    value,
    labelKey: `dashboard.trend.tab.${value}`,
  }))
  return props.pro
    ? [...base, { value: 'latency' as const, labelKey: 'dashboard.trend.tab.latency' }]
    : base
})

/** Effective metric: guards the latency tab if `pro` flips off while active. */
const activeMetric = computed<TrendMetric>(() =>
  metric.value === 'latency' && !props.pro ? 'requests' : metric.value,
)

const isEmpty = computed(() =>
  activeMetric.value === 'latency' ? !props.latency?.labels.length : !props.daily?.length,
)

const currencySymbol = computed(() => getCurrencySymbol(props.currency))

const chartOption = computed<EChartsOption>(() =>
  activeMetric.value === 'latency' ? buildLatencyOption() : buildDailyOption(activeMetric.value),
)

// ———————————————————————— daily (all-tier) tabs ————————————————————————

function metricValue(row: DailyTrend, m: DailyMetric): number | null {
  if (m === 'requests') return row.count
  if (m === 'tokens') return row.tokens
  if (m === 'cost') return row.cost
  // Zero-traffic day → null so ECharts breaks the line instead of showing a fake 0%.
  if (!row.count) return null
  return ((row.error_count_daily ?? 0) / row.count) * 100
}

/** Error rate in percent when the day exceeds the anomaly threshold, else null. */
function anomalyRate(row: DailyTrend): number | null {
  if (!row.count) return null
  const rate = ((row.error_count_daily ?? 0) / row.count) * 100
  return rate > ANOMALY_RATE ? rate : null
}

function formatMetricValue(m: DailyMetric, v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  if (m === 'cost') return `${currencySymbol.value}${formatCost(v)}`
  if (m === 'errorRate') return `${v.toFixed(2)}%`
  return formatTokensCompact(v)
}

/** Local-time MM/DD label; dayjs (unlike `new Date`) does not treat 'YYYY-MM-DD' as UTC. */
function dateLabel(date: string): string {
  return dayjs(date).format('MM/DD')
}

function dot(color: string): string {
  return `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px"></span>`
}

function buildDailyOption(m: DailyMetric): EChartsOption {
  const rows = props.daily ?? []
  const labels = rows.map((r) => dateLabel(r.date))
  const values = rows.map((r) => metricValue(r, m))
  const hasPrev = props.prevDaily.length > 0
  // Compare period aligns by day index (day 1..N); extra prev days are not drawn.
  const prevValues = hasPrev
    ? props.prevDaily.slice(0, rows.length).map((r) => metricValue(r, m))
    : []

  const label = t(`dashboard.trend.tab.${m}`)
  const prevLabel = t('dashboard.trend.prevPeriod')
  const lineColor = m === 'errorRate' ? DANGER : PRIMARY
  const areaColor = m === 'errorRate' ? 'rgba(245,63,63,0.25)' : 'rgba(29,78,216,0.25)'
  const slider = rows.length > 30
  const dataZoom: EChartsOption['dataZoom'] = slider
    ? [{ type: 'slider', height: 16, bottom: 8 }]
    : [{ type: 'inside' }]

  const axisFormatter =
    m === 'cost'
      ? (v: number) => `${currencySymbol.value}${formatCost(v)}`
      : m === 'errorRate'
        ? (v: number) => `${v}%`
        : (v: number) => formatTokensCompact(v)

  // Anomalous days (>5% errors) flagged on the main series in every daily tab.
  const anomalyMarks = rows
    .map((row, i) => ({ i, isAnomaly: anomalyRate(row) !== null }))
    .filter(({ isAnomaly }) => isAnomaly)
    // An anomaly implies count > 0, so values[i] is never null here.
    .map(({ i }) => ({
      name: labels[i],
      coord: [i, values[i] as number],
      symbol: 'pin' as const,
      symbolSize: 34,
      itemStyle: { color: DANGER },
      label: { formatter: '!', color: '#fff', fontSize: 12, fontWeight: 'bold' as const },
    }))

  const series: LineSeriesOption[] = [
    {
      name: label,
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: lineColor },
      lineStyle: { width: 2 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: areaColor },
            { offset: 1, color: 'rgba(0,0,0,0)' },
          ],
        },
      },
      data: values,
      markPoint: anomalyMarks.length ? { data: anomalyMarks, animation: false } : undefined,
    },
  ]
  if (hasPrev) {
    series.push({
      name: prevLabel,
      type: 'line',
      smooth: true,
      symbol: 'none',
      itemStyle: { color: PREV },
      lineStyle: { width: 1.5, type: 'dashed' },
      data: prevValues,
    })
  }

  const tooltipFormatter = (params: unknown) => {
    const list = (Array.isArray(params) ? params : [params]) as { dataIndex: number }[]
    const idx = list[0]?.dataIndex ?? 0
    const row = rows[idx]
    if (!row) return ''
    const cur = values[idx] ?? null
    const prev = hasPrev ? (prevValues[idx] ?? null) : null
    const lines = [row.date]
    lines.push(`${dot(lineColor)}${label}: ${formatMetricValue(m, cur)}`)
    if (hasPrev) {
      let delta = ''
      if (cur !== null && prev !== null && prev !== 0) {
        const pct = ((cur - prev) / prev) * 100
        delta = ` (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)`
      }
      lines.push(`${dot(PREV)}${prevLabel}: ${formatMetricValue(m, prev)}${delta}`)
    }
    const rate = anomalyRate(row)
    if (rate !== null) {
      lines.push(
        `⚠ ${t('dashboard.trend.anomalyDay')} · ${row.error_count_daily ?? 0} (${rate.toFixed(1)}%)`,
      )
    }
    return lines.join('<br/>')
  }

  return {
    tooltip: {
      trigger: 'axis',
      className: 'echarts-tooltip-diy',
      axisPointer: { type: 'cross' },
      formatter: tooltipFormatter,
    },
    legend: {
      data: hasPrev ? [label, prevLabel] : [label],
      top: 0,
      right: 0,
      itemWidth: 16,
      itemHeight: 8,
      textStyle: { color: '#86909c', fontSize: 12 },
    },
    grid: { top: 36, right: 24, bottom: slider ? 48 : 36, left: 56 },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: '#e5e6eb' } },
      axisTick: { show: false },
      axisLabel: { color: '#86909c', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f2f3f5' } },
      axisLabel: { color: '#86909c', fontSize: 11, formatter: axisFormatter },
    },
    dataZoom,
    series,
  }
}

// ———————————————————————— latency (Pro DataLens) tab ————————————————————————

function buildLatencyOption(): EChartsOption {
  const l = props.latency
  const labels = l?.labels ?? []
  const latencyName = t('dashboard.avgLatency')
  const ttftName = t('dashboard.firstTokenLatency')
  const slider = labels.length > 30
  const dataZoom: EChartsOption['dataZoom'] = slider
    ? [{ type: 'slider', height: 16, bottom: 8 }]
    : [{ type: 'inside' }]

  const line = (name: string, data: number[], color: string) => ({
    name,
    type: 'line' as const,
    smooth: true,
    symbol: 'circle',
    symbolSize: 6,
    itemStyle: { color },
    lineStyle: { width: 2 },
    areaStyle: {
      color: {
        type: 'linear' as const,
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          {
            offset: 0,
            color: color === LATENCY_GREEN ? 'rgba(0,180,42,0.25)' : 'rgba(29,78,216,0.25)',
          },
          { offset: 1, color: 'rgba(0,0,0,0)' },
        ],
      },
    },
    data,
  })

  return {
    tooltip: {
      trigger: 'axis',
      className: 'echarts-tooltip-diy',
      axisPointer: { type: 'cross' },
      valueFormatter: (v) => formatLatency(Number(v ?? 0)),
    },
    legend: {
      data: [latencyName, ttftName],
      top: 0,
      right: 0,
      itemWidth: 16,
      itemHeight: 8,
      textStyle: { color: '#86909c', fontSize: 12 },
    },
    grid: { top: 36, right: 24, bottom: slider ? 48 : 36, left: 56 },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: '#e5e6eb' } },
      axisTick: { show: false },
      axisLabel: { color: '#86909c', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f2f3f5' } },
      axisLabel: { color: '#86909c', fontSize: 11, formatter: (v: number) => formatLatency(v) },
    },
    dataZoom,
    // No compare overlay here: DataLens has no previous-period latency.
    series: [
      line(latencyName, l?.latency ?? [], LATENCY_GREEN),
      line(ttftName, l?.ttft ?? [], PRIMARY),
    ],
  }
}

// ———————————————————————— interactions ————————————————————————

function onChartClick(params: ECElementEvent) {
  // Latency tab has no per-date drill semantics; markPoint clicks are not data points.
  // Note: clicking the prev-period dashed line drills into the current-period row at
  // the same day index — intended, since both series share the current-period x axis.
  if (activeMetric.value === 'latency' || params.componentType !== 'series') return
  const row = props.daily?.[params.dataIndex]
  if (row) emit('drill', { date: row.date, metric: activeMetric.value })
}
</script>

<style scoped lang="less">
.trend-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>
