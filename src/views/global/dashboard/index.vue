<template>
  <div class="global-dashboard">
    <!-- Header -->
    <div class="global-dashboard__header">
      <div>
        <h2 class="global-dashboard__title">{{ t('globalDashboard.title') }}</h2>
        <p class="global-dashboard__subtitle">
          {{ t('globalDashboard.subtitle', { name: userStore.user?.display_name || '' }) }}
        </p>
      </div>
    </div>

    <!-- 统计时区提醒：平台管理员登录后落在本页，首装跳过了向导时也要能在这里配置 -->
    <div class="global-dashboard__timezone">
      <StatsTimezoneBanner @saved="fetchDashboardData" />
    </div>

    <a-spin :loading="loading" style="width: 100%">
      <!-- KPI Stats Bar — 6 metrics -->
      <div class="global-dashboard__stats">
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--blue">
            <icon-public />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">{{ displayOrgCount }}</span>
            <span class="global-dashboard__stat-label">{{ t('globalDashboard.statOrgs') }}</span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--green">
            <icon-user-group />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">{{ displayMemberCount }}</span>
            <span class="global-dashboard__stat-label">{{ t('globalDashboard.statMembers') }}</span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--orange">
            <icon-lock />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">{{ displayKeyCount }}</span>
            <span class="global-dashboard__stat-label">{{ t('globalDashboard.statKeys') }}</span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--cyan">
            <icon-bar-chart />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">
              {{ formatNumber(usageStats.total_requests) }}
            </span>
            <span class="global-dashboard__stat-label">
              {{ t('globalDashboard.statRequests') }}
            </span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--red">
            <icon-storage />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">
              {{ currencySymbol }}{{ formatCost(usageStats.total_cost) }}
            </span>
            <span class="global-dashboard__stat-label">{{ t('globalDashboard.statCost') }}</span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--purple">
            <icon-code />
          </div>
          <div class="global-dashboard__stat-info">
            <span class="global-dashboard__stat-value">
              {{ formatTokensCompact(usageStats.total_tokens) }}
            </span>
            <span class="global-dashboard__stat-label">{{ t('globalDashboard.statTokens') }}</span>
          </div>
        </div>
        <div class="global-dashboard__stat-item">
          <div class="global-dashboard__stat-icon global-dashboard__stat-icon--green">
            <icon-sync />
          </div>
          <div class="global-dashboard__stat-info" :title="t('dashboard.kpi.hintCacheHit')">
            <span class="global-dashboard__stat-value">{{ cacheHitRate }}</span>
            <span class="global-dashboard__stat-label">
              {{ t('globalDashboard.statCacheHitRate') }}
            </span>
          </div>
        </div>
      </div>

      <!-- Trend Chart -->
      <a-card
        v-if="dailyTrend.length"
        class="general-card global-dashboard__chart-card"
        :title="t('globalDashboard.trendTitle')"
        :bordered="false"
      >
        <!-- Legacy dual-line chart: /overview is out of scope for the redesign -->
        <SimpleTrendChart :data="dailyTrend" />
      </a-card>

      <!-- Empty State -->
      <EmptyState v-if="!loading && !orgs.length" class="global-dashboard__empty" desc="">
        <div class="global-dashboard__empty-title">{{ t('globalDashboard.emptyTitle') }}</div>
        <div class="global-dashboard__empty-desc">{{ t('globalDashboard.emptyDesc') }}</div>
        <template #action>
          <a-button type="primary" @click="router.push({ name: 'globalOrganizations' })">
            <template #icon><icon-plus /></template>
            {{ t('globalDashboard.createFirst') }}
          </a-button>
        </template>
      </EmptyState>
    </a-spin>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/empty-state.vue'
import { ref, computed, onMounted, onActivated } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/store'
import { orgApi } from '@/api/rbac'
import { usageApi } from '@/api/usage'
import { useLoading } from '@/hooks/loading'
import { formatCost, formatTokensCompact } from '@/utils/format'
import type { Organization, UsageStats, DailyTrend } from '@/types'
import SimpleTrendChart from '@/views/dashboard/components/simple-trend-chart.vue'
import StatsTimezoneBanner from '@/components/stats-timezone-banner.vue'

// Named so <keep-alive :include="['Dashboard','GlobalDashboard']"> can target it.
defineOptions({ name: 'GlobalDashboard' })

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()

const { loading, setLoading } = useLoading(true)

// Org data — used as primary source for org/member/key counts
const orgs = ref<Organization[]>([])

// Usage data
const usageStats = ref<UsageStats>({
  total_requests: 0,
  total_tokens: 0,
  total_cost: 0,
  avg_latency_ms: 0,
  // currencySymbol 把 '' 当作"尚未加载"，沿用默认符号 ¥（同 use-usage-data 的 EMPTY_STATS）
  currency: '',
})
const dailyTrend = ref<DailyTrend[]>([])

// Display values: prefer stats API fields, fallback to org list computation
const displayOrgCount = computed(() => usageStats.value.organization_count ?? orgs.value.length)

const displayMemberCount = computed(
  () =>
    usageStats.value.member_count ?? orgs.value.reduce((sum, o) => sum + (o.member_count ?? 0), 0),
)

const displayKeyCount = computed(
  () =>
    usageStats.value.total_api_keys ?? orgs.value.reduce((sum, o) => sum + (o.key_count ?? 0), 0),
)

// prompt-cache 命中率 = 缓存读取 ÷ 输入 token(input 已含缓存读+写,后端计费口径),
// 与运行大屏/工作台健康带/日志详情同口径
const cacheHitRate = computed(() => {
  const input = usageStats.value.input_tokens ?? 0
  if (!input) return '—'
  return `${(((usageStats.value.cache_read_tokens ?? 0) / input) * 100).toFixed(1)}%`
})

const currencySymbol = computed(() => {
  // 单币种设计：stats.currency 即部署唯一结算币种
  const cur = usageStats.value.currency
  const map: Record<string, string> = { USD: '$', CNY: '¥', EUR: '€', GBP: '£' }
  return (cur && map[cur]) || cur || '¥'
})

// Formatters
function formatNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(Math.round(value))
}

// Data fetching
async function fetchDashboardData() {
  setLoading(true)
  try {
    const [orgsRes, statsRes, dailyRes] = await Promise.allSettled([
      orgApi.list(),
      usageApi.stats(),
      usageApi.daily({ days: 7 }),
    ])

    if (orgsRes.status === 'fulfilled') {
      orgs.value = orgsRes.value.data
    }

    if (statsRes.status === 'fulfilled') {
      usageStats.value = { ...usageStats.value, ...statsRes.value.data }
    }

    if (dailyRes.status === 'fulfilled') {
      dailyTrend.value = dailyRes.value.data
    }
  } finally {
    setLoading(false)
  }
}

onMounted(() => {
  fetchDashboardData()
})

// keep-alive refresh: re-fetch on reactivation so cached data doesn't go stale.
onActivated(() => {
  fetchDashboardData()
})
</script>

<style scoped lang="less">
.global-dashboard {
  &__header {
    margin-bottom: 24px;
  }

  // 提示条不显示时组件不渲染内容（只剩注释节点），:empty 让它不占间距
  &__timezone:not(:empty) {
    margin-bottom: 24px;
  }

  &__title {
    font-size: 20px;
    font-weight: 600;
    color: var(--color-text-1);
    margin: 0 0 4px;
  }

  &__subtitle {
    font-size: 14px;
    color: var(--color-text-3);
    margin: 0;
  }

  // KPI Stats Bar
  &__stats {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 16px;
    margin-bottom: 16px;
  }

  &__stat-item {
    background: var(--color-bg-2);
    border: 1px solid var(--color-border-2);
    border-radius: var(--cl-radius-lg);
    padding: 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    transition:
      box-shadow 0.2s,
      border-color 0.2s;

    &:hover {
      box-shadow: var(--cl-shadow-raised);
      border-color: var(--color-border-3);
    }
  }

  &__stat-icon {
    width: 44px;
    height: 44px;
    border-radius: var(--cl-radius-lg);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 20px;

    &--blue {
      background: rgb(var(--cl-primary-1));
      color: rgb(var(--cl-primary-6));
    }
    &--green {
      background: rgba(0, 180, 42, 0.1);
      color: #00b42a;
    }
    &--orange {
      background: rgba(255, 125, 0, 0.1);
      color: #ff7d00;
    }
    &--cyan {
      background: rgba(15, 198, 194, 0.1);
      color: #0fc6c2;
    }
    &--red {
      background: rgba(245, 63, 63, 0.1);
      color: #f53f3f;
    }
    &--purple {
      background: rgba(114, 46, 209, 0.1);
      color: #722ed1;
    }
  }

  &__stat-info {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__stat-value {
    font-size: 20px;
    font-weight: 700;
    color: var(--color-text-1);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__stat-label {
    font-size: 12px;
    color: var(--color-text-3);
    line-height: 1;
    margin-top: 4px;
  }

  // Chart
  &__chart-card {
    margin-bottom: 24px;

    :deep(.arco-card-body) {
      padding-top: 12px;
    }
  }

  // Empty
  &__empty {
    padding: 64px 0;
  }

  &__empty-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-1);
    margin-top: 12px;
  }

  &__empty-desc {
    font-size: 14px;
    color: var(--color-text-3);
    margin: 4px 0 16px;
  }
}

// Responsive: stack KPI on smaller screens
@media (max-width: 1200px) {
  .global-dashboard__stats {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .global-dashboard__stats {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
