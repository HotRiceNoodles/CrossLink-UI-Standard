<template>
  <div class="dashboard-page">
    <!-- 首次加载骨架屏：页头 + 健康带 + 主图形两行，避免整页白屏转圈 -->
    <div v-if="booting" class="dashboard-skeleton">
      <a-skeleton animation :loading="true" :title="{ width: '30%' }" :paragraph="{ rows: 0 }" />
      <div class="sk-card">
        <a-skeleton animation :loading="true" :title="{ width: '20%' }" :paragraph="{ rows: 2 }" />
      </div>
      <div class="sk-kpi-row">
        <div class="sk-card">
          <a-skeleton
            animation
            :loading="true"
            :title="{ width: '20%' }"
            :paragraph="{ rows: 4 }"
          />
        </div>
        <div class="sk-card">
          <a-skeleton
            animation
            :loading="true"
            :title="{ width: '20%' }"
            :paragraph="{ rows: 4 }"
          />
        </div>
      </div>
    </div>

    <a-spin v-else :loading="loading" style="width: 100%">
      <div class="page-content">
        <!-- Header: 静态页标题 + tier badge + version | time-range toolbar -->
        <div class="dashboard-header">
          <div class="dash-greeting">
            <h1 class="greeting-title">
              {{ t('dashboard.pageTitle') }}
              <a-tag v-if="license?.tier" color="arcoblue" size="small">
                {{ tierLabel }}
              </a-tag>
              <span v-if="systemInfo?.version" class="greeting-version">
                v{{ systemInfo.version }}
              </span>
            </h1>
          </div>
          <RangeToolbar
            :mode="mode"
            :compare="compare"
            :loading="loading"
            :last-updated="lastUpdated"
            @update:mode="onModeUpdate"
            @update:compare="compare = $event"
            @refresh="refreshAll"
          />
        </div>

        <!-- 健康层请求全部失败（会话过期/后端不可达）：归零的健康带会被误读为「一切正常」，
             用显式错误 + 重试替代，且不更新 lastUpdated -->
        <a-alert v-if="healthFailed" type="error" class="health-fail-banner">
          {{ t('dashboard.loadFailed') }}
          <a-button type="text" size="small" @click="refreshAll">
            {{ t('dashboard.refresh') }}
          </a-button>
        </a-alert>

        <!-- 系统初始设置提醒横幅：后端 setup_needed 未完成时显示 -->
        <a-alert v-if="showSetupBanner" type="warning" class="setup-banner" closable>
          {{ t('setup.banner') }}
          <a-button type="text" size="small" @click="reopenSetup">
            {{ t('setup.reopen') }}
          </a-button>
        </a-alert>

        <!-- Onboarding 引导横幅：仅当无 provider 且未完成向导时显示 -->
        <a-alert
          v-if="showOnboardingBanner"
          type="info"
          class="onboarding-banner"
          closable
          @close="dismissOnboardingBanner"
        >
          {{ t('onboarding.subtitle') }}
          <a-button type="text" size="small" @click="reopenOnboarding">
            {{ t('onboarding.reopenFromEmpty') }}
          </a-button>
        </a-alert>

        <!-- 中心数据区：健康状态带 -->
        <HealthBand
          class="health-band-wrap"
          :summary="summary"
          :stats="usageStats"
          :deltas="kpiDeltas"
          :spark="spark"
          :provider-online="providerOnline"
          :circuit-count="circuits.length"
          :currency="usageStats.currency"
          :range-days="days"
          :key-stats="keyStats"
          :ttft-ms="ttftAvgMs"
          @status-click="scrollToAttention"
        />

        <!-- 流量与质量：趋势图 + 关注面板 -->
        <section class="dash-section">
          <h3 class="section-title">{{ t('dashboard.section.trend') }}</h3>
          <a-grid :cols="24" :col-gap="16" :row-gap="16">
            <a-grid-item :span="16">
              <TrendChart
                :daily="dailyTrend"
                :prev-daily="compare ? prevDailyTrend : []"
                :latency="
                  userStore.isProOrAbove
                    ? { labels: perfLabels, latency: perfLatency, ttft: perfTtft }
                    : null
                "
                :currency="usageStats.currency"
                :pro="userStore.isProOrAbove"
                @drill="onTrendDrill"
              />
            </a-grid-item>
            <a-grid-item :span="8">
              <div ref="attentionAnchor" class="attention-anchor">
                <AttentionPanel
                  :circuits="circuits"
                  :budgets="budgetAttentions"
                  :readiness="readinessAttentions"
                  :loading="attentionLoading"
                  @reset-circuit="onResetCircuit"
                />
              </div>
            </a-grid-item>
          </a-grid>
        </section>

        <!-- 模型与消耗：Top 模型表（模型/请求/Token/费用一张表）+ (Pro: Top 团队/密钥；
             团队是 Pro 及以上能力，社区版不渲染不发请求) -->
        <section class="dash-section">
          <h3 class="section-title">{{ t('dashboard.section.models') }}</h3>
          <a-grid :cols="24" :col-gap="16" :row-gap="16">
            <a-grid-item :span="userStore.isProOrAbove ? 8 : 24">
              <TopNTable
                :title="t('dashboard.topModels')"
                :rows="topModelRows"
                :columns="topNColumnsBar"
                :loading="detailLoading"
                :currency-symbol="currencySymbol"
                :drill-route="{ name: 'usageStatistics', queryKey: 'model' }"
                badge
              />
            </a-grid-item>
            <template v-if="userStore.isProOrAbove">
              <a-grid-item :span="8">
                <TopNTable
                  :title="t('dashboard.topTeams')"
                  :rows="topTeamRows"
                  :columns="topNColumns"
                  :loading="detailLoading"
                  :currency-symbol="currencySymbol"
                />
              </a-grid-item>
              <a-grid-item :span="8">
                <TopNTable
                  :title="t('dashboard.topKeys')"
                  :rows="topKeyRows"
                  :columns="topNColumns"
                  :loading="detailLoading"
                  :currency-symbol="currencySymbol"
                >
                  <template #extra>
                    <a-tag color="arcoblue" size="small">{{ t('tier.pro') }}</a-tag>
                  </template>
                </TopNTable>
              </a-grid-item>
            </template>
          </a-grid>
        </section>
      </div>
    </a-spin>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onActivated, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Message } from '@arco-design/web-vue'
import dayjs from 'dayjs'
import { usageApi } from '@/api/usage'
import { systemApi } from '@/api/system'
import { licenseApi } from '@/api/license'
import { keyApi } from '@/api/key'
import { providerApi } from '@/api/provider'
import { readinessApi } from '@/api/readiness'
import { datalensApi, buildTimeseriesQuery, buildTopNQuery } from '@/api/datalens'
import { useLoading } from '@/hooks/loading'
import { useUserStore } from '@/store'
import { useTierLabel } from '@/utils/license'
import { getCurrencySymbol } from '@/utils/currency'
import { ONBOARDING_DONE_KEY, useOnboardingGuard } from '@/composables/use-onboarding-wizard'
import { SETUP_REOPEN_EVENT } from '@/composables/use-system-setup'
import { useRange, dailyFetchDays, type RangeMode } from './composables/use-range'
import { toTimeLabels, toSeries, toTopN, type TopNRow } from './composables/datalens-helpers'
import { summarizeHealth } from './composables/health'
import {
  collectBudgetAttentions,
  collectReadinessAttentions,
  type BudgetAttention,
} from './composables/attention'
import RangeToolbar from './components/range-toolbar.vue'
import HealthBand from './components/health-band.vue'
import type { KpiDeltas } from './components/health-band.vue'
import TrendChart from './components/trend-chart.vue'
import type { TrendMetric } from './components/trend-chart.vue'
import AttentionPanel from './components/attention-panel.vue'
import TopNTable from './components/top-n-table.vue'
import type {
  UsageStats,
  DailyTrend,
  ModelDistribution,
  Provider,
  ProviderCircuit,
  SystemInfo as SystemInfoType,
  LicenseStatus,
  DataLensMetricKey,
} from '@/types'
import type { ReadinessCheck } from '@/types/readiness'

// Named so <keep-alive :include="['Dashboard','GlobalDashboard']> can target it.
defineOptions({ name: 'Dashboard' })

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()
const tierLabelFn = useTierLabel()
const { loading, setLoading } = useLoading(true)
// 首次加载用骨架屏；之后的时间范围切换保持原内容不闪白
const loaded = ref(false)
const booting = computed(() => loading.value && !loaded.value)
const { mode, compare, setPreset, setCustom, days, dateBounds, prevDateBounds, datalensTimeRange } =
  useRange('7d')

// ————————————————— 三层数据状态 —————————————————

// 第一层（健康带 + 趋势图骨架）。
// shallowRef：ref 的深度 UnwrapRef 会把 required 字段（currency）变成可选，
// 与 HealthBand 的 stats: UsageStats prop 类型冲突；stats 仅整体替换。
const usageStats = shallowRef<UsageStats>({
  total_requests: 0,
  total_tokens: 0,
  total_cost: 0,
  avg_latency_ms: 0,
  currency: 'CNY',
})
const dailyTrend = ref<DailyTrend[]>([])
const prevDailyTrend = ref<DailyTrend[]>([])
const prevStats = ref<UsageStats | null>(null)
const circuits = ref<ProviderCircuit[]>([])
/** null = 尚未加载（在线数显示 —）；也用于 onboarding 空判定 */
const providers = ref<Provider[] | null>(null)
const lastUpdated = ref('')
/** 健康层核心请求全部失败时为 true：显示错误横幅 + 重试，而非归零的健康带。 */
const healthFailed = ref(false)

// 第二层（关注面板）
const attentionLoading = ref(false)
const readinessAttentions = ref<ReadinessCheck[]>([])
const budgetAttentions = ref<BudgetAttention[]>([])
/** 活跃/总密钥数：active = usage-summary 里近 7 天有调用的 key 数 */
const keyStats = ref<{ active: number; total: number } | null>(null)
const systemInfo = ref<SystemInfoType | null>(null)
const license = ref<LicenseStatus | null>(null)

// 第三层（模型/Top-N 明细 + Pro DataLens）
const detailLoading = ref(false)
const modelDistribution = ref<ModelDistribution[]>([])
const topTeamRows = ref<TopNRow[]>([])
const topKeyRows = ref<TopNRow[]>([])
const perfLabels = ref<string[]>([])
const perfLatency = ref<number[]>([])
const perfTtft = ref<number[]>([])

// Onboarding 引导横幅：仅当无 provider 且未标记完成时显示。
const showOnboardingBanner = ref(false)
const { blocked: onboardingBlocked, runOnboarding } = useOnboardingGuard()

// 系统初始设置横幅：setup_needed 且当前用户可执行时显示（无需额外请求）。
const showSetupBanner = computed(
  () => userStore.setupNeeded && userStore.hasPermission('system:update'),
)

const tierLabel = computed(() => tierLabelFn(license.value?.tier || 'community'))

function reopenSetup() {
  window.dispatchEvent(new CustomEvent(SETUP_REOPEN_EVENT))
}

function dismissOnboardingBanner() {
  showOnboardingBanner.value = false
}

function reopenOnboarding() {
  // blocked 时 runOnboarding 会弹提示而非静默失败
  runOnboarding()
  showOnboardingBanner.value = false
}

/** 复用 fetchHealth 已拉取的 provider 列表，不再单独请求。 */
function checkOnboardingBanner() {
  if (localStorage.getItem(ONBOARDING_DONE_KEY)) return
  if (!userStore.hasPermission('provider:create')) return
  if (onboardingBlocked.value) return // 全局视角：会创建无主资源，不引导
  if (providers.value !== null && providers.value.length === 0) showOnboardingBanner.value = true
}

// ————————————————— 派生数据 —————————————————

const summary = computed(() => summarizeHealth(dailyTrend.value, circuits.value.length))

const spark = computed(() => ({
  requests: dailyTrend.value.map((d) => d.count ?? 0),
  tokens: dailyTrend.value.map((d) => d.tokens ?? 0),
  cost: dailyTrend.value.map((d) => d.cost ?? 0),
}))

const providerOnline = computed(() => (providers.value === null ? null : providers.value.length))

/** 首 Token 延迟窗口均值（DataLens 日均序列的算术平均；社区版无数据 → null 显示 —）。 */
const ttftAvgMs = computed(() => {
  const series = perfTtft.value.filter((v) => Number.isFinite(v))
  if (!series.length) return null
  return series.reduce((sum, v) => sum + v, 0) / series.length
})

/** % change vs previous period; undefined when prev is missing/zero (avoid misleading ∞). */
function pctDelta(cur: number, prev: number | undefined): number | undefined {
  if (prev === undefined || prev === 0) return undefined
  return ((cur - prev) / prev) * 100
}

/** 成功率 delta（百分点）= 上一期成功率 - 本期成功率，由两期 errorRate 推导。 */
const kpiDeltas = computed<KpiDeltas>(() => {
  if (!compare.value) return {}
  const cur = summary.value.errorRate
  const prev = summarizeHealth(prevDailyTrend.value, 0).errorRate
  return {
    requests: pctDelta(usageStats.value.total_requests, prevStats.value?.total_requests),
    tokens: pctDelta(usageStats.value.total_tokens, prevStats.value?.total_tokens),
    cost: pctDelta(usageStats.value.total_cost, prevStats.value?.total_cost),
    latency: pctDelta(usageStats.value.avg_latency_ms, prevStats.value?.avg_latency_ms),
    successRate: cur === null || prev === null ? undefined : (prev - cur) * 100,
  }
})

const currencySymbol = computed(() => getCurrencySymbol(usageStats.value.currency))

const TOPN_METRICS: DataLensMetricKey[] = ['requests', 'total_tokens', 'cost']
// teams/keys tables: plain numeric columns (narrow cards)
const topNColumns = computed(() => [
  {
    key: 'requests' as DataLensMetricKey,
    label: t('dashboard.topnRequests'),
    kind: 'number' as const,
  },
  {
    key: 'total_tokens' as DataLensMetricKey,
    label: t('dashboard.topnTokens'),
    kind: 'tokens' as const,
  },
  {
    key: 'cost' as DataLensMetricKey,
    label: t('dashboard.topnCost'),
    kind: 'currency' as const,
  },
])

// models 表：Token 列带相对条形，请求/费用为数值列——一张表同时可比四个维度
const topNColumnsBar = computed(() => [
  {
    key: 'requests' as DataLensMetricKey,
    label: t('dashboard.topnRequests'),
    kind: 'number' as const,
  },
  {
    key: 'total_tokens' as DataLensMetricKey,
    label: t('dashboard.topnTokens'),
    kind: 'bar' as const,
  },
  {
    key: 'cost' as DataLensMetricKey,
    label: t('dashboard.topnCost'),
    kind: 'currency' as const,
  },
])

// Top 模型行来自 /usage/models（limit=100），全 tier 可用，无需 DataLens
const topModelRows = computed<TopNRow[]>(() =>
  modelDistribution.value.map((m) => ({
    name: m.model && m.model !== '-' ? m.model : t('dashboard.unknownModel'),
    values: { requests: m.count, total_tokens: m.tokens, cost: m.cost },
  })),
)

// ————————————————— 数据获取（三层渐进解锁） —————————————————

/**
 * 过期响应防护：快速切换范围（30d→7d）时，慢的旧响应不得覆盖新数据，
 * 旧的 finally 也不得提前清掉新调用设置的 loading。每次调用递增 token，
 * await 之后 token 已过期即放弃本次结果。
 */
let healthReqId = 0

/** 健康层结果：ok=已应用；stale=已被更新的调用取代（不碰任何状态）；failed=核心请求全部失败。 */
type HealthStatus = 'ok' | 'stale' | 'failed'

/**
 * 第一层：健康带 + 趋势图骨架。compare 开启时 stats 打两个窗口；
 * daily 仅支持 days 参数（窗口止于今天），对比期通过拉取双倍窗口
 * 再按 dateBounds.start_date 切分得到，不产生额外请求。
 */
async function fetchHealth(id: number): Promise<HealthStatus> {
  const wantCompare = compare.value
  // /usage/daily 只接受 days（止于今天的滚动窗口）：窗口长度须覆盖区间起点
  // （daysBack = 今天到 start_date 的天数），否则自定义历史区间的早期日期会丢失。
  // 早于 90 天的区间后端设计上不可达，选择器已禁选；clamp 仅作兜底。
  const daysBack = dayjs().diff(dayjs(dateBounds.value.start_date), 'day') + 1
  const results = await Promise.allSettled([
    usageApi.stats({ ...dateBounds.value }),
    wantCompare ? usageApi.stats({ ...prevDateBounds.value }) : null,
    // 90d 对比时双倍窗口会被后端 clamp 到 90，对比期不完整 → delta 显示为无数据
    usageApi.daily({ days: dailyFetchDays(days.value, daysBack, wantCompare) }),
    providerApi.circuits(),
    providerApi.list(),
  ])
  if (id !== healthReqId) return 'stale'
  const [statsRes, prevStatsRes, dailyRes, circuitsRes, providersRes] = results

  if (statsRes.status === 'fulfilled') usageStats.value = statsRes.value.data
  prevStats.value =
    wantCompare && prevStatsRes.status === 'fulfilled' && prevStatsRes.value
      ? prevStatsRes.value.data
      : null

  if (dailyRes.status === 'fulfilled') {
    const all = dailyRes.value.data
    if (wantCompare) {
      // 双倍窗口止于今天：自定义历史区间须补 end_date 上界，
      // 否则当前期会吃到区间之后到今天的全部行，图表窗口被撑大
      const { start_date, end_date } = dateBounds.value
      dailyTrend.value = all.filter((d) => d.date >= start_date && d.date <= end_date)
      prevDailyTrend.value = all.filter((d) => d.date < start_date)
    } else {
      dailyTrend.value = all
      prevDailyTrend.value = []
    }
  }

  if (circuitsRes.status === 'fulfilled') {
    circuits.value = circuitsRes.value.data.circuits ?? []
  }
  if (providersRes.status === 'fulfilled') {
    providers.value = providersRes.value.data ?? []
  }

  // 全部核心请求失败（如会话过期/后端不可达）→ 交由调用方报错；
  // compare 关闭时的 null 占位按 fulfilled 计，需从分母剔除
  const failures = results.filter((r) => r.status === 'rejected').length
  const expected = wantCompare ? results.length : results.length - 1
  return failures === expected ? 'failed' : 'ok'
}

let attentionSeq = 0

/** 第二层：关注面板（readiness / 预算 / 版本与授权），不阻塞首屏。 */
async function fetchAttention() {
  const seq = ++attentionSeq
  attentionLoading.value = true
  try {
    const [readinessRes, usageRes, keysRes, sysRes, licRes] = await Promise.allSettled([
      readinessApi.get(),
      usageApi.keyUsageSummary(),
      keyApi.list(),
      systemApi.info(),
      licenseApi.status(),
    ])
    if (seq !== attentionSeq) return

    // 单项失败保留旧值：关注面板的语义是「旧数据好过空列表」，
    // 清空反而会渲染误导性的「一切正常」
    if (readinessRes.status === 'fulfilled' && readinessRes.value) {
      readinessAttentions.value = collectReadinessAttentions(readinessRes.value.data.checks ?? [])
    }
    if (usageRes.status === 'fulfilled' && keysRes.status === 'fulfilled') {
      budgetAttentions.value = collectBudgetAttentions(keysRes.value.data, usageRes.value.data)
      keyStats.value = {
        // 近 7 天有调用即活跃（week_requests > 0）
        active: usageRes.value.data.filter((u) => u.week_requests > 0).length,
        total: keysRes.value.data.length,
      }
    }
    if (sysRes.status === 'fulfilled' && sysRes.value) systemInfo.value = sysRes.value.data
    if (licRes.status === 'fulfilled' && licRes.value) license.value = licRes.value.data
  } finally {
    // stale 调用不得清 loading：loading 属于进行中的最新调用
    if (seq === attentionSeq) attentionLoading.value = false
  }
}

let detailSeq = 0

/** 第三层：模型/团队明细（全 tier）+ Pro DataLens 延迟序列与密钥排行，后台加载。 */
async function fetchDetail() {
  const seq = ++detailSeq
  // 先清空，避免范围切换时短暂显示上一范围的旧序列
  modelDistribution.value = []
  topTeamRows.value = []
  topKeyRows.value = []
  perfLabels.value = []
  perfLatency.value = []
  perfTtft.value = []
  detailLoading.value = true
  try {
    // Pro 才有 DataLens 查询与团队维度（团队管理为 enterprise 能力，team-stats 聚合
    // 自 Pro 起可用）；非 Pro 传 null 占位，allSettled 结果仍按位取
    const tr = userStore.isProOrAbove ? datalensTimeRange.value : null
    const [modelsRes, teamsRes, perfRes, keysRes] = await Promise.allSettled([
      usageApi.models({ days: days.value, limit: 100 }),
      tr ? usageApi.teamStats({ days: days.value, limit: 10 }) : null,
      tr ? datalensApi.query(buildTimeseriesQuery(['avg_latency', 'avg_ttft'], tr)) : null,
      tr ? datalensApi.query(buildTopNQuery('key', TOPN_METRICS, tr, 'cost', 10)) : null,
    ])
    if (seq !== detailSeq) return

    if (modelsRes.status === 'fulfilled') {
      modelDistribution.value = modelsRes.value.data
    }
    if (teamsRes.status === 'fulfilled' && teamsRes.value) {
      topTeamRows.value = teamsRes.value.data.map((s) => ({
        name: s.team_name,
        values: { requests: s.total_requests, total_tokens: s.total_tokens, cost: s.total_cost },
      }))
    }
    if (perfRes.status === 'fulfilled' && perfRes.value) {
      const rows = perfRes.value.data.rows
      perfLabels.value = toTimeLabels(rows)
      perfLatency.value = toSeries(rows, 'avg_latency')
      perfTtft.value = toSeries(rows, 'avg_ttft')
    }
    if (keysRes.status === 'fulfilled' && keysRes.value) {
      topKeyRows.value = toTopN(keysRes.value.data, 'key', TOPN_METRICS)
    }
  } finally {
    if (seq === detailSeq) detailLoading.value = false
  }
}

/** 健康层（带 loading 遮罩）；成功才点亮 lastUpdated，全部失败由 healthFailed 提示重试。 */
async function loadHealthLayer() {
  const id = ++healthReqId
  setLoading(true)
  let status: HealthStatus = 'ok'
  try {
    status = await fetchHealth(id)
  } finally {
    if (id === healthReqId) {
      setLoading(false)
      loaded.value = true
      if (status === 'ok') lastUpdated.value = dayjs().format('HH:mm:ss')
      if (status !== 'stale') healthFailed.value = status === 'failed'
    }
  }
}

/** 全量刷新：健康层阻塞，关注/明细两层并行后台跑。 */
async function refreshAll() {
  await loadHealthLayer()
  fetchAttention()
  fetchDetail()
}

// ————————————————— 交互 —————————————————

function onModeUpdate(m: RangeMode) {
  if (m.type === 'preset') setPreset(m.preset)
  else setCustom(m.start, m.end)
}

const attentionAnchor = ref<HTMLElement>()

/** 健康带状态徽章点击 → 滚动定位到关注面板。 */
function scrollToAttention() {
  attentionAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/**
 * 趋势图下钻 → 请求日志页。日志页仅识别 start_date/end_date/session_id；
 * metric 无一一对应的过滤字段（错误=4xx+5xx 无法单选），只带日期。
 */
function onTrendDrill({ date }: { date: string; metric: TrendMetric }) {
  router.push({ name: 'requestLogs', query: { start_date: date, end_date: date } })
}

/** 关注面板重置熔断（文案/参数与供应商页 resetCircuit 对齐）。
 *  走 loadHealthLayer 而非裸 fetchHealth：数据确实刷新过，lastUpdated 应一并更新。 */
async function onResetCircuit(circuit: ProviderCircuit) {
  try {
    await providerApi.resetCircuit(circuit.provider, circuit.model)
    Message.success(t('common.updateSuccess'))
    await loadHealthLayer()
  } catch {
    Message.error(t('common.operationFail'))
  }
}

// 范围/对比变化：范围变 → 全量刷新；对比开关只影响健康层
watch(mode, () => refreshAll())
watch(compare, () => loadHealthLayer())

onMounted(async () => {
  await refreshAll()
  checkOnboardingBanner()
})

// keep-alive refresh: re-fetch on reactivation so cached data doesn't go stale.
// 首次挂载时 onActivated 也会触发一次，跳过以避免重复请求。
let skipFirstActivate = true
onActivated(() => {
  if (skipFirstActivate) {
    skipFirstActivate = false
    return
  }
  refreshAll()
})
</script>

<style scoped lang="less">
.dashboard-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 8px;

  .sk-kpi-row {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }

  .sk-card {
    background: var(--color-bg-2);
    border-radius: var(--cl-radius-lg);
    padding: 20px;
    box-shadow: var(--cl-shadow-card);
  }
}

.dashboard-page {
  padding: 0;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dashboard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

// 无卡片的紧凑页头：标题行内联徽标与版本
.dash-greeting {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.greeting-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text-1);
  margin: 0;
  line-height: 1.4;
}

.greeting-version {
  font-size: 12px;
  font-weight: 400;
  color: var(--color-text-3);
}

.onboarding-banner,
.setup-banner,
.health-fail-banner {
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
}

.health-band-wrap {
  display: block;
}

.dash-section {
  .section-title {
    margin: 8px 0 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-1);
  }

  :deep(.arco-grid) {
    margin-top: 12px;
  }
}

.attention-anchor {
  height: 100%;
}
</style>
