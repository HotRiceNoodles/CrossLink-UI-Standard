<template>
  <a-card class="general-card health-band">
    <div class="band-main">
      <!-- 状态徽章区：整块可点击，跳转供应商/熔断详情；title 给出判档归因 -->
      <div
        class="status-badge"
        :class="`status-${summary.level}`"
        role="button"
        tabindex="0"
        :title="statusReasonText"
        @click="emit('status-click')"
        @keydown.enter.prevent="emit('status-click')"
        @keydown.space.prevent="emit('status-click')"
      >
        <div class="status-main">
          <span class="status-dot" />
          <span class="status-word">{{ t(`dashboard.status.${summary.level}`) }}</span>
        </div>
        <div class="status-sub">
          <span>{{ providersOnlineText }}</span>
          <span class="status-sub-sep">·</span>
          <span>{{ circuitsText }}</span>
          <template v-if="summary.insufficient">
            <span class="status-sub-sep">·</span>
            <span>{{ t('dashboard.statusReason.insufficientShort') }}</span>
          </template>
          <!-- 异常/降级时的下钻指引:带窗口日期 + status=error 直达错误日志 -->
          <template v-if="showErrorDrill">
            <span class="status-sub-sep">·</span>
            <a
              class="error-drill"
              :title="t('dashboard.statusReason.drillTip')"
              @click.stop.prevent="goErrorLogs"
            >
              {{ t('dashboard.viewErrorLogs') }}
            </a>
          </template>
        </div>
      </div>

      <!-- 5 张主 KPI：bare 模式，无卡片壳 -->
      <div class="kpi-row">
        <KpiCard
          bare
          :value="stats.total_requests"
          :label="t('dashboard.totalRequests')"
          tone="neutral"
          :delta="deltas.requests"
          :sparkline="spark.requests"
        />
        <KpiCard
          bare
          :value="stats.total_tokens"
          :label="t('dashboard.tokenUsage')"
          tone="neutral"
          :format="formatTokensCompact"
          :delta="deltas.tokens"
          :sparkline="spark.tokens"
        />
        <KpiCard
          bare
          accent
          :value="successRate"
          :label="t('dashboard.kpi.successRate')"
          :tone="levelTone"
          :precision="1"
          suffix="%"
          :delta="deltas.successRate"
        />
        <KpiCard
          bare
          :value="stats.avg_latency_ms"
          :label="t('dashboard.avgLatency')"
          tone="neutral"
          :format="formatLatency"
          :delta="deltas.latency"
          :invert-trend="true"
        />
        <KpiCard
          bare
          :value="stats.total_cost"
          :label="t('dashboard.totalCost')"
          tone="info"
          :precision="2"
          :prefix="currencySymbol"
          :delta="deltas.cost"
          :sparkline="spark.cost"
        />
      </div>
    </div>

    <!-- 次级行：细分隔线下的 6 个轻量数据（title 悬停给口径） -->
    <div class="secondary-row">
      <div v-for="m in secondaryStats" :key="m.key" class="stat-cell" :title="m.title">
        <span class="stat-value">{{ m.display }}</span>
        <span class="stat-label">{{ m.label }}</span>
      </div>
    </div>
  </a-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import KpiCard from './kpi-card.vue'
import type { HealthSummary } from '../composables/health'
import { formatLatency, formatTokensCompact } from '@/utils/format'
import { getCurrencySymbol } from '@/utils/currency'
import type { UsageStats } from '@/types'

/**
 * Period-over-period deltas computed by the parent when compare mode is on;
 * an empty object renders no delta chips. Units differ per metric:
 * requests/tokens/cost/latency are percent CHANGE vs the previous period,
 * successRate is a difference in percentage POINTS.
 */
export interface KpiDeltas {
  requests?: number
  tokens?: number
  successRate?: number
  latency?: number
  cost?: number
}

const props = withDefaults(
  defineProps<{
    summary: HealthSummary
    /** 总成本/平均延迟用 stats 口径（成功率等质量指标用 summary） */
    stats: UsageStats
    deltas?: KpiDeltas
    spark?: { requests: number[]; tokens?: number[]; cost: number[] }
    /** null = 在线数未知（如供应商列表尚未加载） */
    providerOnline?: number | null
    circuitCount?: number
    currency?: string
    /** 活跃/总密钥数；null = 未加载（显示 —） */
    keyStats?: { active: number; total: number } | null
    /** 首 Token 延迟窗口均值（Pro · DataLens 日均）；null = 无数据（社区版或未加载） */
    ttftMs?: number | null
    /** 健康统计的时间窗（ISO 日期）：异常/降级时「查看错误日志」带窗口下钻；null = 不显示链接 */
    errorWindow?: { start_date: string; end_date: string } | null
  }>(),
  {
    deltas: () => ({}),
    spark: () => ({ requests: [], cost: [] }),
    providerOnline: null,
    circuitCount: 0,
    currency: 'CNY',
    keyStats: null,
    ttftMs: null,
    errorWindow: null,
  },
)

const emit = defineEmits<{ 'status-click': [] }>()

const { t } = useI18n()
const router = useRouter()

// 健康等级 → 成功率卡片语义色（ok=绿 / degraded=橙 / critical=红）
const LEVEL_TONE = { ok: 'positive', degraded: 'warning', critical: 'critical' } as const
const levelTone = computed(() => LEVEL_TONE[props.summary.level])

/** 成功率显示为百分数（同 delta 的百分点口径）；errorRate 为 null 时保持 null → 空态 '—'。 */
const successRate = computed(() =>
  props.summary.errorRate == null ? null : (1 - props.summary.errorRate) * 100,
)

const currencySymbol = computed(() => getCurrencySymbol(props.currency))

const providersOnlineText = computed(() =>
  props.providerOnline == null ? '—' : t('dashboard.providersOnline', { n: props.providerOnline }),
)

const circuitsText = computed(() =>
  props.circuitCount > 0
    ? `${t('dashboard.activeCircuits')} ${props.circuitCount}`
    : t('dashboard.noCircuits'),
)
/** 徽标原生 title:列出当前档位的判据,回答「为什么异常」。 */
const statusReasonText = computed(() => {
  const parts: string[] = []
  if (props.summary.level === 'critical' || props.summary.level === 'degraded') {
    if (props.summary.errorRate != null && props.summary.errorRate > 0) {
      parts.push(
        t('dashboard.statusReason.errorRate', {
          rate: (props.summary.errorRate * 100).toFixed(1),
        }),
      )
    }
    if (props.circuitCount > 0) {
      parts.push(t('dashboard.statusReason.circuits', { n: props.circuitCount }))
    }
    if (props.summary.fallbackRate > 0) {
      parts.push(
        t('dashboard.statusReason.fallbackRate', {
          rate: (props.summary.fallbackRate * 100).toFixed(1),
        }),
      )
    }
  }
  if (props.summary.insufficient) {
    parts.push(t('dashboard.statusReason.insufficient', { n: props.summary.totalRequests }))
  }
  if (!parts.length) return t('dashboard.statusReason.ok')
  return parts.join(' · ')
})

/** 异常/降级且有窗口时显示下钻链接(样本不足也可能判 ok,不显示) */
const showErrorDrill = computed(() => props.errorWindow != null && props.summary.level !== 'ok')

function goErrorLogs() {
  const w = props.errorWindow
  if (!w) return
  router.push({
    name: 'requestLogs',
    query: { status: 'error', start_date: w.start_date, end_date: w.end_date },
  })
}

/** 显示层 clamp 到 ≤100%，防脏数据（cacheHitRate 函数本身保持忠实比值）。 */
const cacheHitText = computed(() => {
  const rate = props.summary.cacheHitRate
  if (rate == null) return '—'
  return `${(Math.min(rate, 1) * 100).toFixed(1)}%`
})

const activeKeysText = computed(() =>
  props.keyStats ? `${props.keyStats.active} / ${props.keyStats.total}` : '—',
)

const ttftText = computed(() => (props.ttftMs == null ? '—' : formatLatency(props.ttftMs)))

const secondaryStats = computed(() => [
  {
    key: 'activeKeys',
    label: t('dashboard.kpi.activeKeys'),
    display: activeKeysText.value,
    title: t('dashboard.kpi.hintActiveKeys'),
  },
  {
    key: 'ttft',
    label: t('dashboard.kpi.ttft'),
    display: ttftText.value,
    title: t('dashboard.kpi.hintTtft'),
  },
  {
    key: 'cacheHit',
    label: t('dashboard.kpi.cacheHit'),
    display: cacheHitText.value,
    title: t('dashboard.kpi.hintCacheHit'),
  },
  {
    key: 'fallbacks',
    label: t('dashboard.kpi.fallbacks'),
    display: props.summary.fallbackCount.toLocaleString(),
    title: '',
  },
  {
    key: 'retries',
    label: t('dashboard.kpi.retries'),
    display: props.summary.retryCount.toLocaleString(),
    title: '',
  },
  {
    key: 'guardrails',
    label: t('dashboard.kpi.guardrails'),
    display: props.summary.guardrailCount.toLocaleString(),
    title: '',
  },
])
</script>

<style scoped lang="less">
.health-band {
  :deep(.arco-card-body) {
    padding: 20px 24px;
  }
}

.band-main {
  display: flex;
  align-items: stretch;
  gap: 24px;
}

// —— 状态徽章区 ——
.status-badge {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 8px 16px 8px 12px;
  margin: -8px 0;
  border-radius: var(--cl-radius-md);
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s;
  white-space: nowrap;

  &:hover,
  &:focus-visible {
    background-color: var(--color-fill-2);
    outline: none;
  }
}

.status-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-word {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.2;
}

.status-ok .status-dot {
  background-color: rgb(var(--green-6));
}
.status-degraded .status-dot {
  background-color: rgb(var(--orange-6));
}
.status-critical .status-dot {
  background-color: rgb(var(--red-6));
}

.status-sub {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-3);
  line-height: 1;
}

// 异常/降级时的错误日志下钻链接
.error-drill {
  color: rgb(var(--cl-primary-6));
  cursor: pointer;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

// —— 主 KPI 行 ——
.kpi-row {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}

@media (max-width: 1100px) {
  .band-main {
    flex-direction: column;
    gap: 16px;
  }

  .kpi-row {
    grid-template-columns: repeat(2, 1fr);
  }
}

// —— 次级行 ——
.secondary-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px 24px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border-2);

  @media (max-width: 1100px) {
    grid-template-columns: repeat(3, 1fr);
  }
}

.stat-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.stat-value {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-1);
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  white-space: nowrap;
}

.stat-label {
  font-size: 12px;
  color: var(--color-text-4);
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
