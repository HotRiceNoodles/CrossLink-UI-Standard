<template>
  <div>
    <div class="scr-m-stats">
      <div v-for="s in stats" :key="s[0]">
        <b>{{ s[1] }}</b>
        <span>{{ s[0] }}</span>
      </div>
    </div>
    <div class="scr-m-chart">
      <Chart :option="option" width="100%" height="100%" />
    </div>
    <div class="scr-m-note">{{ t('screen.detail.kpiNote') }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '@/components/chart/index.vue'
import { asStats, asDaily } from '../../data/sources'
import {
  SCREEN_COLORS,
  compactNumber,
  compactTokens,
  compactCost,
} from '../../theme/screen-palette'
import { buildAreaOption, type AreaPoint } from '../../theme/area-option'

const props = defineProps<{ metric: 'requests' | 'tokens' | 'cost' | 'errorRate' }>()

const { t } = useI18n()
const screenData =
  inject<ReturnType<typeof import('../../composables/use-screen-data').useScreenData>>('screenData')

const statsData = computed(() => asStats(screenData?.store.stats1d.data))
const daily = computed(() => asDaily(screenData?.store.daily30.data) ?? [])

const pick = (d: (typeof daily.value)[number]): number => {
  switch (props.metric) {
    case 'requests':
      return d.count
    case 'tokens':
      return d.tokens
    case 'cost':
      return d.cost
    case 'errorRate':
      return d.count > 0 ? ((d.error_count_daily ?? 0) / d.count) * 100 : 0
  }
}

const points = computed<AreaPoint[]>(() =>
  daily.value.map((d) => ({ date: d.date, value: pick(d) })),
)

const cfg = computed(() => {
  const s = statsData.value
  const vals = points.value.map((p) => p.value)
  switch (props.metric) {
    case 'requests':
      return {
        title: t('screen.kpi.requests'),
        color: SCREEN_COLORS.blue,
        fmt: (v: number) => compactNumber(v),
        tiles: [
          [t('screen.detail.today'), s ? compactNumber(s.total_requests) : '—'],
          [
            t('screen.detail.avg30'),
            compactNumber(vals.reduce((a, b) => a + b, 0) / (vals.length || 1)),
          ],
          [t('screen.detail.peak30'), vals.length ? compactNumber(Math.max(...vals)) : '—'],
        ] as [string, string][],
      }
    case 'tokens':
      return {
        title: t('screen.kpi.tokens'),
        color: SCREEN_COLORS.cyan,
        fmt: (v: number) => compactTokens(v),
        tiles: [
          [t('screen.detail.today'), s ? compactTokens(s.total_tokens) : '—'],
          [
            t('screen.detail.avg30'),
            compactTokens(vals.reduce((a, b) => a + b, 0) / (vals.length || 1)),
          ],
          [t('screen.detail.peak30'), vals.length ? compactTokens(Math.max(...vals)) : '—'],
        ] as [string, string][],
      }
    case 'cost':
      return {
        title: t('screen.kpi.cost'),
        color: SCREEN_COLORS.orange,
        fmt: (v: number) => compactCost(v),
        tiles: [
          [t('screen.detail.today'), s ? compactCost(s.total_cost) : '—'],
          [t('screen.detail.sum30'), compactCost(vals.reduce((a, b) => a + b, 0))],
          [t('screen.detail.peak30'), vals.length ? compactCost(Math.max(...vals)) : '—'],
        ] as [string, string][],
      }
    default:
      return {
        title: t('screen.kpi.errorRate'),
        color: SCREEN_COLORS.red,
        fmt: (v: number) => v.toFixed(2) + '%',
        tiles: [
          [
            t('screen.detail.today'),
            s?.error_rate != null ? (s.error_rate * 100).toFixed(2) + '%' : '—',
          ],
          [
            t('screen.detail.avg30'),
            (vals.reduce((a, b) => a + b, 0) / (vals.length || 1)).toFixed(2) + '%',
          ],
          [t('screen.detail.threshold'), '1%'],
        ] as [string, string][],
      }
  }
})

const stats = computed(() => cfg.value.tiles)
const option = computed(() => buildAreaOption(points.value, cfg.value.color, cfg.value.fmt))
</script>
