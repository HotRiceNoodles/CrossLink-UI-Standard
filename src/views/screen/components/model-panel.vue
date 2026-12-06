<template>
  <section class="screen-frame">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.models.title') }}</h2>
      <span class="sub">{{ t('screen.models.today') }}</span>
    </div>
    <div class="screen-fbody body">
      <div class="donut-wrap">
        <Chart :option="donutOption" width="180px" height="180px" />
        <div class="donut-center">
          <div class="n">{{ totalCalls }}</div>
          <div class="c">{{ t('screen.models.totalCalls') }}</div>
        </div>
      </div>
      <div class="mlist">
        <div v-for="m in models" :key="m.model" class="mrow" @click="openDetail(m)">
          <span class="sw" :style="{ background: m.color }" />
          <span class="mn">
            {{ m.model }}
            <small>{{ m.pct }}%</small>
          </span>
          <span class="mv">
            <b>{{ compactNumber(m.count) }}</b>
            · {{ compactTokens(m.tokens) }} · {{ compactCost(m.cost) }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '@/components/chart/index.vue'
import type { EChartsOption } from 'echarts'
import { asModels } from '../data/sources'
import {
  CATEGORY_ORDER,
  SCREEN_COLORS,
  compactNumber,
  compactTokens,
  compactCost,
} from '../theme/screen-palette'

const { t } = useI18n()
const openModal = inject<(type: string, arg: unknown) => void>('screenModal')
function openDetail(m: (typeof models.value)[number]) {
  openModal?.('model', m)
}
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')

const models = computed(() => {
  const raw = asModels(screenData?.store.models1d.data) ?? []
  const total = raw.reduce((a, b) => a + b.count, 0) || 1
  return raw.slice(0, 6).map((m, i) => ({
    ...m,
    pct: Math.round((m.count / total) * 100),
    color: CATEGORY_ORDER[i % CATEGORY_ORDER.length],
  }))
})

const totalCalls = computed(() => compactNumber(models.value.reduce((a, b) => a + b.count, 0)))

const donutOption = computed<EChartsOption>(() => ({
  backgroundColor: 'transparent',
  color: models.value.map((m) => m.color),
  series: [
    {
      type: 'pie',
      radius: ['58%', '80%'],
      center: ['50%', '50%'],
      label: { show: false },
      labelLine: { show: false },
      itemStyle: { borderColor: '#0d1220', borderWidth: 2 },
      data: models.value.map((m) => ({ name: m.model, value: m.count })),
      animationDuration: 600,
    },
  ],
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(8,15,29,0.95)',
    borderColor: 'rgba(120,200,255,0.38)',
    textStyle: { color: '#eaf2ff', fontSize: 12 },
    formatter: (raw: unknown) => {
      const p = raw as { name: string; value: number; percent: number }
      return `${p.name}<br/>${compactNumber(p.value)} ${t('screen.kpi.unitTimes')} · ${p.percent}%`
    },
  },
}))

void SCREEN_COLORS
</script>

<style lang="less" scoped>
.body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.donut-wrap {
  position: relative;
  height: 168px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  pointer-events: none;

  .n {
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .c {
    font-size: 10.5px;
    color: var(--scr-ink-3);
  }
}

.mlist {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}

.mrow {
  cursor: pointer;
  display: grid;
  grid-template-columns: 8px 1fr auto;
  gap: 8px;
  align-items: center;
  padding: 3px 4px;

  .sw {
    width: 8px;
    height: 8px;
    border-radius: 2.5px;
  }
  .mn {
    font-size: 12.5px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    small {
      color: var(--scr-ink-3);
      font-size: 10.5px;
      margin-inline-start: 6px;
    }
  }
  .mv {
    text-align: end;
    font-size: 12px;
    color: var(--scr-ink-2);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    b {
      color: var(--scr-ink-1);
    }
  }
}
</style>
