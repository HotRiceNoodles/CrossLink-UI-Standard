<template>
  <a-card class="general-card sessions-panel">
    <template #title>
      <a-space :size="8">
        <span>{{ t('usageStat.sessionsTitle') }}</span>
        <a-tooltip :content="t('usageStat.sessionsTip')">
          <icon-info-circle style="color: var(--color-text-4)" />
        </a-tooltip>
      </a-space>
    </template>
    <template #extra>
      <a-radio-group v-model="sort" type="button" size="small" @change="onSortChange">
        <a-radio value="last_at">{{ t('usageStat.sortRecent') }}</a-radio>
        <a-radio value="requests">{{ t('usageStat.sortRequests') }}</a-radio>
        <a-radio value="tokens">{{ t('usageStat.sortTokens') }}</a-radio>
        <a-radio value="billable_cost">{{ t('usageStat.sortCost') }}</a-radio>
      </a-radio-group>
    </template>

    <a-table
      :data="rows"
      :loading="loading"
      :pagination="pagination"
      row-key="session_id"
      size="small"
      @page-change="onPageChange"
    >
      <template #columns>
        <a-table-column :title="t('usageStat.colSession')" :width="180" ellipsis tooltip>
          <template #cell="{ record }">
            <span class="mono">{{ record.session_id }}</span>
          </template>
        </a-table-column>
        <a-table-column :title="t('ops.tableKey')" :width="150" ellipsis tooltip>
          <template #cell="{ record }">
            <span v-if="record.api_key_name">{{ record.api_key_name }}</span>
            <span v-else class="muted">-</span>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.colRequestsErrors')" :width="110" align="center">
          <template #cell="{ record }">
            {{ record.requests }}
            <a-tag v-if="record.errors > 0" color="red" size="small">{{ record.errors }}</a-tag>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.metricInputTokens')" :width="100" align="right">
          <template #cell="{ record }">{{ formatTokensCompact(record.input_tokens) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.metricOutputTokens')" :width="100" align="right">
          <template #cell="{ record }">{{ formatTokensCompact(record.output_tokens) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.kpiCost')" :width="110" align="right">
          <template #cell="{ record }">{{ symbol }}{{ record.billable_cost.toFixed(4) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.colFirstLast')" :width="170">
          <template #cell="{ record }">
            {{ formatTime(record.last_at) }}
            <div class="muted small">{{ formatTime(record.first_at) }}</div>
          </template>
        </a-table-column>
        <a-table-column :title="t('common.actions')" :width="80" align="center">
          <template #cell="{ record }">
            <a-tooltip :content="t('usageStat.drillBySession')">
              <a-button type="text" size="small" @click="$emit('drill-session', record.session_id)">
                <template #icon><icon-search /></template>
              </a-button>
            </a-tooltip>
          </template>
        </a-table-column>
      </template>
      <template #empty>
        <EmptyState :desc="t('usageStat.sessionsEmpty')" />
      </template>
    </a-table>

    <div v-if="withoutSession > 0" class="without-note">
      {{ t('usageStat.withoutSession', [withoutSession]) }}
    </div>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { usageApi } from '@/api/usage'
import { useLoading } from '@/hooks/loading'
import { formatTime, formatTokensCompact } from '@/utils/format'
import { getCurrencySymbol } from '@/utils/currency'
import EmptyState from '@/components/empty-state.vue'
import type { UsageQuery, UsageSessionRow } from '@/types'

const props = defineProps<{
  query: UsageQuery
}>()
defineEmits<{ 'drill-session': [sessionId: string] }>()

const { t } = useI18n()
const { loading, setLoading } = useLoading()

const rows = ref<UsageSessionRow[]>([])
const withoutSession = ref(0)
const total = ref(0)
const page = ref(1)
const pageSize = 20
const sort = ref('last_at')

// 单币种平台:取首行币种(空表回落默认符号)
const symbol = computed(() => getCurrencySymbol(rows.value[0]?.currency))

async function fetch() {
  setLoading(true)
  try {
    const res = await usageApi.sessions({
      ...props.query,
      page: page.value,
      page_size: pageSize,
      sort: sort.value,
    })
    rows.value = res.data ?? []
    withoutSession.value = res.without_session_count ?? 0
    total.value = res.pagination?.total ?? 0
  } catch {
    rows.value = []
    withoutSession.value = 0
    total.value = 0
  } finally {
    setLoading(false)
  }
}

const pagination = computed(() => ({
  total: total.value,
  current: page.value,
  pageSize,
  showTotal: true,
}))

function onPageChange(p: number) {
  page.value = p
  fetch()
}

function onSortChange() {
  page.value = 1
  fetch()
}

watch(
  () => props.query,
  () => {
    page.value = 1
    fetch()
  },
  { deep: true },
)

onMounted(fetch)
</script>

<style scoped lang="less">
.sessions-panel {
  .mono {
    font-family: var(--cl-font-mono);
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-4);
    font-size: 12px;
  }

  .small {
    font-size: 11px;
  }

  .without-note {
    margin-top: 8px;
    color: var(--color-text-3);
    font-size: 12px;
  }
}
</style>
