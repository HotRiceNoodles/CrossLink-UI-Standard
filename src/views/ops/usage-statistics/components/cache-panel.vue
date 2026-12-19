<template>
  <a-card class="general-card cache-panel">
    <template #title>{{ t('usageStat.cacheTitle') }}</template>
    <template #extra>
      <a-tooltip :content="t('usageStat.cachePanelTip')">
        <icon-info-circle style="color: var(--color-text-4)" />
      </a-tooltip>
    </template>

    <!-- 命中率是客户视角的核心指标：两个大数字优先展示 -->
    <div class="rate-row">
      <div class="rate-block">
        <div class="rate-value">{{ promptCacheRate }}</div>
        <div class="rate-label">{{ t('usageStat.promptCache') }}</div>
        <div class="rate-sub">
          {{ t('usageStat.cacheReadTokens') }}:
          {{ (stats.cache_read_tokens ?? 0).toLocaleString() }} /
          {{ (stats.input_tokens ?? 0).toLocaleString() }}
        </div>
      </div>
      <a-divider direction="vertical" style="height: 64px" />
      <div class="rate-block">
        <div class="rate-value">{{ respCacheRate }}</div>
        <div class="rate-label">{{ t('usageStat.responseCache') }}</div>
        <div class="rate-sub">
          {{ t('usageStat.cacheHitRequests') }}: {{ stats.cache_hit_requests ?? 0 }} /
          {{ stats.total_requests }}
        </div>
      </div>
      <a-divider direction="vertical" style="height: 64px" />
      <!-- 折扣为客户省钱口径,与命中率并列;token 量降为辅助 -->
      <div class="rate-block">
        <div class="rate-value">{{ discountDisplay }}</div>
        <div class="rate-label">{{ t('usageStat.savingsLabel') }}</div>
        <div class="rate-sub">
          <template v-if="(stats.cache_discount_rows ?? 0) > 0">
            {{ t('usageStat.discountRows', [stats.cache_discount_rows ?? 0]) }}
          </template>
          <a-tooltip v-else :content="t('usageStat.discountNotRecorded')">
            <span class="muted">{{ t('usageStat.notRecorded') }}</span>
          </a-tooltip>
        </div>
      </div>
    </div>

    <!-- token 明细:折叠弱化,关心的用户展开看 -->
    <a-collapse :default-active-key="[]" :bordered="false" class="token-detail">
      <a-collapse-item key="tokens" :header="t('usageStat.tokenDetail')">
        <a-descriptions :column="4" size="small" bordered>
          <a-descriptions-item :label="t('usageStat.cacheReadTokens')">
            {{ formatTokensCompact(stats.cache_read_tokens ?? 0) }}
          </a-descriptions-item>
          <a-descriptions-item :label="t('usageStat.cacheWriteTokens')">
            {{ formatTokensCompact(stats.cache_creation_tokens ?? 0) }}
          </a-descriptions-item>
          <a-descriptions-item :label="t('usageStat.cacheWrite1h')">
            {{ formatTokensCompact(stats.cache_creation_1h_tokens ?? 0) }}
          </a-descriptions-item>
          <a-descriptions-item :label="t('usageStat.engineCache')">
            <a-tooltip :content="t('usageStat.engineCacheTip')">
              {{ formatTokensCompact(stats.engine_cache_created_tokens ?? 0) }}
            </a-tooltip>
          </a-descriptions-item>
          <a-descriptions-item :label="t('usageStat.cacheHitDiscount')">
            <template v-if="(stats.cache_hit_discount_rows ?? 0) > 0">
              {{ symbol }}{{ (stats.cache_hit_discount ?? 0).toFixed(4) }}
            </template>
            <span v-else class="muted">—</span>
          </a-descriptions-item>
          <a-descriptions-item :label="t('usageStat.responseCacheNote')">
            <span class="muted">{{ t('usageStat.hitSkipsUpstream') }}</span>
          </a-descriptions-item>
        </a-descriptions>
      </a-collapse-item>
    </a-collapse>
  </a-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getCurrencySymbol } from '@/utils/currency'
import { formatTokensCompact } from '@/utils/format'
import type { UsageStats } from '@/types'

const props = defineProps<{ stats: UsageStats }>()
const { t } = useI18n()

const symbol = computed(() => getCurrencySymbol(props.stats.currency))

function rate(hit: number | undefined, total: number): string {
  if (!total) return '—'
  return `${(((hit ?? 0) / total) * 100).toFixed(1)}%`
}

// prompt-cache 命中率 = 缓存读取 ÷ 输入 token(input 已含缓存读+写,后端计费口径),
// 与运行大屏/仪表盘健康带/日志详情同口径;命中请求数口径见 token 明细折叠区
const promptCacheRate = computed(() =>
  rate(props.stats.cache_read_tokens, props.stats.input_tokens ?? 0),
)
// 响应缓存命中率 = 网关 HIT 请求数 / 总请求数
const respCacheRate = computed(() =>
  rate(props.stats.cache_hit_requests, props.stats.total_requests),
)

// 节省金额 = prompt-cache 折扣 + 响应缓存 HIT 折扣(均为成本口径)
const discountDisplay = computed(() => {
  const rows = (props.stats.cache_discount_rows ?? 0) + (props.stats.cache_hit_discount_rows ?? 0)
  if (!rows) return symbol.value + '0'
  const sum = (props.stats.cache_discount ?? 0) + (props.stats.cache_hit_discount ?? 0)
  return `${symbol.value}${sum.toFixed(4)}`
})
</script>

<style scoped lang="less">
.cache-panel {
  .rate-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0 8px;
  }

  .rate-block {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 20px;

    &:first-child {
      padding-inline-start: 0;
    }
  }

  .rate-value {
    font-size: 28px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--color-text-1);
  }

  .rate-label {
    font-size: 13px;
    color: var(--color-text-2);
  }

  .rate-sub {
    font-size: 12px;
    color: var(--color-text-4);
  }

  .token-detail {
    :deep(.arco-collapse-item-content) {
      padding-top: 0;
    }
  }

  .muted {
    color: var(--color-text-4);
    font-size: 12px;
  }
}
</style>
