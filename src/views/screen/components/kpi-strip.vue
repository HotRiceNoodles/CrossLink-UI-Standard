<template>
  <section class="screen-frame kstrip">
    <!-- 4 个英雄指标:大数字 + 环比 + 14 天 sparkline -->
    <div v-for="h in heroes" :key="h.key" class="hero" @click="openDetail(h.key)">
      <div class="ic" :style="{ background: h.color }">{{ h.glyph }}</div>
      <div class="col">
        <div class="lbl">
          {{ h.label }}
          <span class="st" :class="h.stateClass">{{ h.stateText }}</span>
        </div>
        <div class="val">
          {{ h.value }}
          <small>{{ h.unit }}</small>
        </div>
        <div class="dlt">
          <span v-if="h.delta" class="chip" :class="h.deltaClass">{{ h.deltaPct }}</span>
          <span class="note">{{ h.note }}</span>
        </div>
      </div>
      <div class="spark">
        <svg :viewBox="`0 0 100 40`" preserveAspectRatio="none" v-html="h.sparkSvg" />
      </div>
    </div>
    <div class="kdiv" />

    <!-- 4 个 SLA 紧凑指标 -->
    <div v-for="p in perfs" :key="p.key" class="perf" :class="p.cls">
      <div class="pl">{{ p.label }}</div>
      <div class="pv">
        {{ p.value }}
        <small>{{ p.unit }}</small>
      </div>
      <div class="pd">{{ p.note }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { asStats, asDaily } from '../data/sources'
import { SCREEN_COLORS } from '../theme/screen-palette'
import { compactNumber, compactTokens, compactCost } from '../theme/screen-palette'

const { t, te } = useI18n()
const openModal = inject<(type: string, arg: unknown) => void>('screenModal')
const METRIC_BY_KEY: Record<string, 'requests' | 'tokens' | 'cost' | 'errorRate'> = {
  req: 'requests',
  tok: 'tokens',
  cost: 'cost',
  err: 'errorRate',
}
function openDetail(key: string) {
  openModal?.('kpi', METRIC_BY_KEY[key])
}
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')

const stats = computed(() => asStats(screenData?.store.stats1d.data))
const daily = computed(() => asDaily(screenData?.store.daily30.data) ?? [])

// 环比:今日实时值(stats days=1)vs 昨日(daily 含今日部分日,昨日为倒数第二条)
const yesterday = computed(() => daily.value[daily.value.length - 2])

function deltaOf(cur?: number, prev?: number): { pct: string; up: boolean; good: boolean } | null {
  if (cur == null || prev == null || prev === 0) return null
  const pct = ((cur - prev) / prev) * 100
  const up = pct >= 0
  return { pct: `${Math.abs(pct).toFixed(1)}%`, up, good: true }
}

// 命中率 = 读取 / 输入(input_tokens 已含缓存读+写,后端计费口径;
// 曾误用 total_tokens 作分母,输出 token 会稀释命中率)
const cacheHit = computed(() => {
  const s = stats.value
  if (!s?.cache_read_tokens || !s.input_tokens) return undefined
  return (s.cache_read_tokens / s.input_tokens) * 100
})

function sparkSvg(series: number[], color: string, mode: 'line' | 'area' | 'bars'): string {
  if (!series.length) return ''
  const max = Math.max(...series) * 1.12
  const min = Math.min(...series) * 0.92
  const range = max - min || 1
  const X = (i: number) => (100 / (series.length - 1)) * i
  const Y = (v: number) => 40 - 3 - ((v - min) / range) * 32
  if (mode === 'bars') {
    const bw = (100 / series.length) * 0.52
    return series
      .map((v, i) => {
        const cx = (100 / series.length) * (i + 0.5)
        const h = Math.max(1, 36 - Y(v))
        return `<rect x="${(cx - bw / 2).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${color}" opacity="0.85"/>`
      })
      .join('')
  }
  const pts = series.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')
  const area =
    mode === 'area' ? `<polygon points="0,40 ${pts} 100,40" fill="${color}" opacity="0.16"/>` : ''
  return `${area}<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(series.length - 1).toFixed(1)}" cy="${Y(series[series.length - 1]).toFixed(1)}" r="2.6" fill="${color}"/>`
}

const last14 = (pick: (d: (typeof daily.value)[number]) => number) =>
  daily.value.slice(-14).map(pick)

const heroes = computed(() => {
  const s = stats.value
  const errRate = s?.error_rate != null ? s.error_rate * 100 : undefined
  const errOk = errRate == null || errRate < 1
  const reqDelta = deltaOf(s?.total_requests, yesterday.value?.count)
  const tokDelta = deltaOf(s?.total_tokens, yesterday.value?.tokens)
  const costDelta = deltaOf(s?.total_cost, yesterday.value?.cost)

  return [
    {
      key: 'req',
      glyph: 'R',
      color: SCREEN_COLORS.blue,
      label: t('screen.kpi.requests'),
      value: s ? compactNumber(s.total_requests) : '—',
      unit: t('screen.kpi.unitTimes'),
      delta: reqDelta,
      deltaPct: reqDelta?.pct ?? '',
      // 请求上升是业务增长 → 绿
      deltaClass: 'ug',
      stateClass: 'ok',
      stateText: t('screen.kpi.stateNormal'),
      note: t('screen.kpi.vsYesterday'),
      sparkSvg: sparkSvg(
        last14((d) => d.count),
        SCREEN_COLORS.blue,
        'bars',
      ),
    },
    {
      key: 'tok',
      glyph: 'T',
      color: SCREEN_COLORS.cyan,
      label: t('screen.kpi.tokens'),
      value: s ? compactTokens(s.total_tokens) : '—',
      unit: '',
      delta: tokDelta,
      deltaPct: tokDelta?.pct ?? '',
      deltaClass: 'ug',
      stateClass: 'ok',
      stateText:
        cacheHit.value != null
          ? `${t('screen.kpi.cacheHit')} ${cacheHit.value.toFixed(1)}%`
          : t('screen.kpi.stateNormal'),
      note: t('screen.kpi.vsYesterday'),
      sparkSvg: sparkSvg(
        last14((d) => d.tokens),
        SCREEN_COLORS.cyan,
        'area',
      ),
    },
    {
      key: 'cost',
      glyph: '¥',
      color: SCREEN_COLORS.orange,
      label: t('screen.kpi.cost'),
      value: s ? compactCost(s.total_cost, s.currency === 'USD' ? '$' : '¥') : '—',
      unit: '',
      delta: costDelta,
      deltaPct: costDelta?.pct ?? '',
      // 成本下降是好事 → 下降绿
      deltaClass: 'dg',
      stateClass: 'ok',
      stateText: t('screen.kpi.stateNormal'),
      note: t('screen.kpi.vsYesterday'),
      sparkSvg: sparkSvg(
        last14((d) => d.cost),
        SCREEN_COLORS.orange,
        'line',
      ),
    },
    {
      key: 'err',
      glyph: 'E',
      color: SCREEN_COLORS.red,
      label: t('screen.kpi.errorRate'),
      value: errRate != null ? errRate.toFixed(2) : '—',
      unit: '%',
      delta: null,
      deltaPct: '',
      deltaClass: 'ub',
      stateClass: errOk ? 'ok' : 'warn',
      stateText: `${t('screen.kpi.threshold')} 1%`,
      note: t('screen.kpi.errorNote'),
      sparkSvg: sparkSvg(
        last14((d) => (d.count > 0 ? ((d.error_count_daily ?? 0) / d.count) * 100 : 0)),
        SCREEN_COLORS.red,
        'line',
      ),
    },
  ]
})

const perfs = computed(() => {
  const s = stats.value
  return [
    {
      key: 'latency',
      label: t('screen.perf.latency'),
      value: s?.avg_latency_ms != null ? Math.round(s.avg_latency_ms).toLocaleString() : '—',
      unit: 'ms',
      cls: '',
      note: t('screen.perf.avg'),
    },
    {
      key: 'ttft',
      label: t('screen.perf.ttft'),
      value:
        s?.avg_first_token_ms != null ? Math.round(s.avg_first_token_ms).toLocaleString() : '—',
      unit: 'ms',
      cls: '',
      note: t('screen.perf.firstToken'),
    },
    {
      key: 'cache',
      label: t('screen.perf.cacheHit'),
      value: cacheHit.value != null ? cacheHit.value.toFixed(1) : '—',
      unit: '%',
      cls: 'pw',
      note: t('screen.perf.promptCache'),
    },
    {
      key: 'keys',
      label: t('screen.perf.activeKeys'),
      value: s?.active_api_keys != null ? String(s.active_api_keys) : '—',
      unit: t('screen.kpi.unitKeys'),
      cls: '',
      note: t('screen.perf.lastHour'),
    },
  ]
})

// te 保留:i18n key 存在性检查供后续视角扩展使用
void te
</script>

<style lang="less" scoped>
.kstrip {
  flex-direction: row;
  align-items: stretch;
  gap: 0;
  padding: 10px 14px;
}

.hero {
  flex: 1.18;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 10px;
  border-radius: 10px;
  transition:
    background 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: rgba(76, 154, 255, 0.06);
    transform: translateY(-1px);
  }

  .ic {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    flex: none;
    display: grid;
    place-items: center;
    font-size: 13px;
    font-weight: 700;
    color: #06121f;
  }
  .lbl {
    font-size: 11.5px;
    color: var(--scr-ink-2);
    display: flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
  }
  .st {
    font-size: 10px;
    padding: 0 6px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    gap: 4px;

    &::before {
      content: '';
      width: 5px;
      height: 5px;
      border-radius: 50%;
    }
    &.ok {
      color: var(--scr-ok);
      background: rgba(52, 211, 153, 0.1);
      &::before {
        background: var(--scr-ok);
      }
    }
    &.warn {
      color: var(--scr-warn);
      background: rgba(251, 191, 36, 0.1);
      &::before {
        background: var(--scr-warn);
      }
    }
  }
  .val {
    font-size: 30px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: 0.3px;
    margin: 2px 0 1px;
    white-space: nowrap;

    small {
      font-size: 13px;
      font-weight: 500;
      color: var(--scr-ink-2);
      margin-inline-start: 3px;
    }
  }
  .dlt {
    font-size: 10.5px;
    color: var(--scr-ink-3);
    display: flex;
    gap: 8px;
    align-items: center;
    white-space: nowrap;
  }
  .chip {
    font-variant-numeric: tabular-nums;
    padding: 0.5px 6px;
    border-radius: 999px;

    &.ug {
      color: var(--scr-ok);
      background: rgba(52, 211, 153, 0.12);
      &::before {
        content: '↑';
      }
    }
    &.dg {
      color: var(--scr-ok);
      background: rgba(52, 211, 153, 0.12);
      &::before {
        content: '↓';
      }
    }
    &.ub {
      color: var(--scr-crit);
      background: rgba(255, 107, 107, 0.12);
      &::before {
        content: '↑';
      }
    }
  }
  .spark {
    margin-inline-start: auto;
    flex: none;
    width: 96px;
    height: 44px;

    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
  }
}

.kdiv {
  width: 1px;
  margin: 6px 2px;
  flex: none;
  background: linear-gradient(180deg, transparent, var(--scr-line-hi), transparent);
}

.perf {
  flex: 0.68;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 2px 10px;
  border-inline-start: 2px solid var(--scr-ok);
  border-radius: 4px;
  transition:
    background 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: rgba(76, 154, 255, 0.06);
    transform: translateY(-1px);
  }

  &.pw {
    border-left-color: var(--scr-warn);
  }
  .pl {
    font-size: 11px;
    color: var(--scr-ink-3);
    white-space: nowrap;
  }
  .pv {
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    small {
      font-size: 11px;
      font-weight: 500;
      color: var(--scr-ink-2);
    }
  }
  .pd {
    font-size: 10.5px;
    color: var(--scr-ink-3);
    white-space: nowrap;
  }
}
</style>
