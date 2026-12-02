<template>
  <a-card class="general-card cache-panel">
    <template #title>{{ t('usageStat.cacheTitle') }}</template>
    <template #extra>
      <a-tooltip :content="t('usageStat.cachePanelTip')">
        <icon-info-circle style="color: var(--color-text-4)" />
      </a-tooltip>
    </template>

    <a-row :gutter="16">
      <!-- Prompt-cache（上游 KV 缓存） -->
      <a-col :span="14">
        <div class="cache-section">
          <div class="cache-section-title">{{ t('usageStat.promptCache') }}</div>
          <a-descriptions :column="3" size="small" bordered>
            <a-descriptions-item :label="t('usageStat.cacheReadTokens')">
              {{ formatTokensCompact(stats.cache_read_tokens ?? 0) }}
            </a-descriptions-item>
            <a-descriptions-item :label="t('usageStat.cacheWriteTokens')">
              {{ formatTokensCompact(stats.cache_creation_tokens ?? 0) }}
            </a-descriptions-item>
            <a-descriptions-item :label="t('usageStat.cacheHitRate')">
              {{ cacheRate }}
            </a-descriptions-item>
            <a-descriptions-item :label="t('usageStat.cacheRequests')">
              {{ stats.cache_requests ?? 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="t('usageStat.cacheDiscount')" :span="2">
              <template v-if="(stats.cache_discount_rows ?? 0) > 0">
                {{ symbol }}{{ (stats.cache_discount ?? 0).toFixed(4) }}
                <span class="muted">
                  （{{ t('usageStat.discountRows', [stats.cache_discount_rows ?? 0]) }}）
                </span>
              </template>
              <a-tooltip v-else :content="t('usageStat.discountNotRecorded')">
                <span class="muted">—</span>
              </a-tooltip>
            </a-descriptions-item>
          </a-descriptions>
        </div>
      </a-col>

      <!-- 响应缓存（网关侧） -->
      <a-col :span="10">
        <div class="cache-section">
          <div class="cache-section-title">{{ t('usageStat.responseCache') }}</div>
          <a-descriptions :column="1" size="small" bordered>
            <a-descriptions-item :label="t('usageStat.cacheHitRequests')">
              {{ stats.cache_hit_requests ?? 0 }}
            </a-descriptions-item>
            <a-descriptions-item :label="t('usageStat.cacheHitDiscount')">
              <template v-if="(stats.cache_hit_discount_rows ?? 0) > 0">
                {{ symbol }}{{ (stats.cache_hit_discount ?? 0).toFixed(4) }}
              </template>
              <a-tooltip v-else :content="t('usageStat.discountNotRecorded')">
                <span class="muted">—</span>
              </a-tooltip>
            </a-descriptions-item>
          </a-descriptions>
          <div class="cache-note">{{ t('usageStat.responseCacheNote') }}</div>
        </div>
      </a-col>
    </a-row>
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

// prompt-cache 命中率 = 命中请求数 / 总请求数
const cacheRate = computed(() => {
  const total = props.stats.total_requests
  if (!total) return '-'
  return `${(((props.stats.cache_requests ?? 0) / total) * 100).toFixed(2)}%`
})
</script>

<style scoped lang="less">
.cache-panel {
  .cache-section-title {
    font-weight: 600;
    margin-bottom: 8px;
  }

  .cache-section {
    height: 100%;
  }

  .cache-note {
    margin-top: 8px;
    color: var(--color-text-3);
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-4);
    font-size: 12px;
  }
}
</style>
