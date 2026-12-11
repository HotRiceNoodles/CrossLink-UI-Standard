<template>
  <a-card class="general-card reconciliation-panel">
    <template #title>
      <a-space :size="8">
        <span>{{ t('usageStat.reconTitle') }}</span>
        <a-tooltip :content="t('usageStat.reconTip')">
          <icon-info-circle style="color: var(--color-text-4)" />
        </a-tooltip>
      </a-space>
    </template>
    <template #extra>
      <span class="recon-window">{{ preview?.start_date }} → {{ preview?.end_date }}</span>
    </template>

    <a-alert
      v-if="preview && preview.cost_basis === 'billable'"
      type="info"
      style="margin-bottom: 12px"
    >
      {{ t('usageStat.reconMasked') }}
    </a-alert>

    <a-table :data="rows" :loading="loading" :pagination="false" row-key="api_key_id" size="small">
      <template #columns>
        <a-table-column :title="t('ops.tableKey')" :width="180" ellipsis tooltip>
          <template #cell="{ record }">
            <span v-if="record.key_name">{{ record.key_name }}</span>
            <span v-else class="mono">{{ record.key_prefix || '-' }}</span>
          </template>
        </a-table-column>
        <a-table-column
          :title="t('ops.tableModelUsed')"
          data-index="model_used"
          :width="160"
          ellipsis
          tooltip
        >
          <template #cell="{ record }">
            <span class="mono">{{ record.model_used }}</span>
          </template>
        </a-table-column>
        <a-table-column
          :title="t('usageStat.kpiRequests')"
          data-index="requests"
          :width="90"
          align="right"
        />
        <a-table-column :title="t('usageStat.metricInputTokens')" :width="100" align="right">
          <template #cell="{ record }">{{ formatTokensCompact(record.input_tokens) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.metricOutputTokens')" :width="100" align="right">
          <template #cell="{ record }">{{ formatTokensCompact(record.output_tokens) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.reconUpstream')" :width="110" align="right">
          <template #cell="{ record }">
            <span v-if="record.upstream_cost != null">
              {{ symbol }}{{ record.upstream_cost.toFixed(4) }}
            </span>
            <span v-else class="muted">—</span>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.reconBillable')" :width="110" align="right">
          <template #cell="{ record }">{{ symbol }}{{ record.billable_cost.toFixed(4) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.reconProfit')" :width="110" align="right">
          <template #cell="{ record }">
            <span
              v-if="record.profit != null"
              :class="record.profit >= 0 ? 'profit-pos' : 'profit-neg'"
            >
              {{ symbol }}{{ record.profit.toFixed(4) }}
            </span>
            <span v-else class="muted">—</span>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.reconCache')" :width="150" align="right">
          <template #cell="{ record }">
            <a-tooltip :content="t('usageStat.reconCacheTip')">
              <span>
                {{ formatTokensCompact(record.cache_read_tokens) }} /
                {{ formatTokensCompact(record.cache_creation_tokens) }}
              </span>
            </a-tooltip>
          </template>
        </a-table-column>
      </template>
      <template #empty>
        <EmptyState :desc="t('usageStat.reconEmpty')" />
      </template>
    </a-table>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { usageApi } from '@/api/usage'
import { useLoading } from '@/hooks/loading'
import { formatTokensCompact } from '@/utils/format'
import { getCurrencySymbol } from '@/utils/currency'
import EmptyState from '@/components/empty-state.vue'
import type { ReconciliationPreview, ReconciliationRow } from '@/types'

const props = defineProps<{
  startDate?: string
  endDate?: string
}>()

const { t } = useI18n()
const { loading, setLoading } = useLoading()

const preview = ref<ReconciliationPreview | null>(null)
const rows = computed<ReconciliationRow[]>(() => preview.value?.rows ?? [])
const symbol = computed(() => getCurrencySymbol(preview.value?.currency))

async function fetch() {
  setLoading(true)
  try {
    const res = await usageApi.reconciliationPreview({
      start_date: props.startDate,
      end_date: props.endDate,
    })
    preview.value = res.data
  } catch {
    preview.value = null
  } finally {
    setLoading(false)
  }
}

watch(
  () => [props.startDate, props.endDate],
  () => fetch(),
)

onMounted(fetch)
</script>

<style scoped lang="less">
.reconciliation-panel {
  .recon-window {
    color: var(--color-text-3);
    font-size: 12px;
  }

  .mono {
    font-family: var(--cl-font-mono);
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-4);
  }

  .profit-pos {
    color: rgb(var(--green-6));
  }

  .profit-neg {
    color: rgb(var(--red-6));
  }
}
</style>
