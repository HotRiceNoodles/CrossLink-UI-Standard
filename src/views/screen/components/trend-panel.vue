<template>
  <section class="screen-frame">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.trend.title') }}</h2>
      <div class="tabs">
        <span
          v-for="m in METRICS"
          :key="m.key"
          class="tb"
          :class="{ on: metric === m.key }"
          @click="metric = m.key"
        >
          {{ t(m.labelKey) }}
        </span>
      </div>
    </div>
    <div class="screen-fhead second">
      <div class="tabs">
        <span v-for="d in DAYS" :key="d" class="tb" :class="{ on: days === d }" @click="days = d">
          {{ t('screen.trend.days', { d }) }}
        </span>
      </div>
    </div>
    <div class="screen-fbody">
      <Chart :option="option" width="100%" height="100%" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import Chart from '@/components/chart/index.vue'
import type { EChartsOption } from 'echarts'
import { asDaily } from '../data/sources'
import { SCREEN_COLORS, compactNumber, compactTokens } from '../theme/screen-palette'

const { t } = useI18n()
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')

const METRICS = [
  { key: 'requests', labelKey: 'screen.trend.requests', color: SCREEN_COLORS.blue },
  { key: 'tokens', labelKey: 'screen.trend.tokens', color: SCREEN_COLORS.cyan },
  { key: 'cost', labelKey: 'screen.trend.cost', color: SCREEN_COLORS.orange },
] as const
const DAYS = [7, 14, 30]

const metric = ref<(typeof METRICS)[number]['key']>('requests')
const days = ref(14)

const rows = computed(() => (asDaily(screenData?.store.daily30.data) ?? []).slice(-days.value))

const option = computed<EChartsOption>(() => {
  const cfg = METRICS.find((m) => m.key === metric.value)!
  const pick = (r: (typeof rows.value)[number]) =>
    metric.value === 'requests' ? r.count : metric.value === 'tokens' ? r.tokens : r.cost
  const fmt =
    metric.value === 'requests'
      ? (v: number) => compactNumber(v)
      : metric.value === 'tokens'
        ? (v: number) => compactTokens(v)
        : (v: number) => `¥${compactNumber(v, 2)}`
  return {
    backgroundColor: 'transparent',
    grid: { left: 52, right: 14, top: 18, bottom: 26 },
    xAxis: {
      type: 'category',
      data: rows.value.map((r) => dayjs(r.date).format('MM/DD')),
      axisLine: { lineStyle: { color: 'rgba(120,175,255,0.22)' } },
      axisLabel: { color: '#63789c', fontSize: 10 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(120,175,255,0.08)' } },
      axisLabel: { color: '#63789c', fontSize: 10, formatter: (v: number) => fmt(v) },
    },
    series: [
      {
        type: 'line',
        data: rows.value.map(pick),
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { color: cfg.color, width: 2 },
        itemStyle: { color: cfg.color },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${cfg.color}30` },
              { offset: 1, color: `${cfg.color}00` },
            ],
          },
        },
        animationDuration: 500,
      },
    ],
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(8,15,29,0.95)',
      borderColor: 'rgba(120,200,255,0.38)',
      textStyle: { color: '#eaf2ff', fontSize: 12 },
      valueFormatter: (v: unknown) => fmt(Number(v)),
    },
  }
})
</script>

<style lang="less" scoped>
.tabs {
  display: flex;
  gap: 3px;
  margin-inline-start: auto;

  .tb {
    padding: 3px 10px;
    border-radius: 7px;
    font-size: 11.5px;
    color: var(--scr-ink-3);
    cursor: pointer;
    border: 1px solid transparent;

    &.on {
      color: var(--scr-ink-1);
      border-color: var(--scr-line-hi);
      background: rgba(34, 211, 238, 0.08);
    }
  }
}

.second {
  margin-bottom: 2px;

  .tabs {
    margin-inline-start: 0;
  }
}
</style>
