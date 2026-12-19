<template>
  <a-card class="general-card attribution-panel">
    <template #title>
      <a-space :size="8">
        <span>{{ t('usageStat.attributionTitle') }}</span>
        <a-tooltip :content="t('usageStat.attributionTip')">
          <icon-info-circle style="color: var(--color-text-4)" />
        </a-tooltip>
      </a-space>
    </template>
    <template #extra>
      <a-radio-group v-model="dim" type="button" size="small" @change="onDimChange">
        <a-radio value="project">{{ t('usageStat.attrProject') }}</a-radio>
        <a-radio value="application">{{ t('usageStat.attrApplication') }}</a-radio>
        <a-radio value="cost_center">{{ t('usageStat.attrCostCenter') }}</a-radio>
        <a-radio value="user">{{ t('usageStat.attrUser') }}</a-radio>
      </a-radio-group>
    </template>

    <a-table
      :data="rows"
      :loading="loading"
      :pagination="pagination"
      row-key="id"
      size="small"
      @page-change="onPage"
    >
      <template #columns>
        <a-table-column :title="t('usageStat.attrColName')" :width="200" ellipsis tooltip>
          <template #cell="{ record }">
            <span v-if="record.id === 0" class="muted">
              {{ t('usageStat.attrUnassigned') }}
            </span>
            <template v-else>
              {{ record.name || `#${record.id}` }}
              <a-tag v-if="record.deleted" color="gray" size="small">
                {{ t('usageStat.attrDeleted') }}
              </a-tag>
            </template>
          </template>
        </a-table-column>
        <a-table-column
          :title="t('usageStat.kpiRequests')"
          data-index="total_requests"
          :width="100"
          align="right"
        />
        <a-table-column :title="t('usageStat.kpiTokens')" :width="110" align="right">
          <template #cell="{ record }">{{ formatTokensCompact(record.total_tokens) }}</template>
        </a-table-column>
        <a-table-column :title="t('usageStat.kpiCost')" :width="120" align="right">
          <template #cell="{ record }">
            {{ symbol }}{{ record.total_billable_cost.toFixed(4) }}
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.metricCacheRead')" :width="100" align="right">
          <template #cell="{ record }">
            {{ formatTokensCompact(record.cache_read_tokens) }}
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.cacheRequests')" :width="100" align="right">
          <template #cell="{ record }">{{ record.cache_requests }}</template>
        </a-table-column>
      </template>
      <template #empty>
        <EmptyState :desc="t('usageStat.attrEmpty')" />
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
import type { AttributionStat } from '@/types'

const props = defineProps<{
  days: number
}>()

const { t } = useI18n()
const { loading, setLoading } = useLoading()

type AttrDim = 'project' | 'application' | 'cost_center' | 'user'

const dim = ref<AttrDim>('project')
const rows = ref<AttributionStat[]>([])
const currency = ref('')
const total = ref(0)
const page = ref(1)
const limit = 20

const symbol = computed(() => getCurrencySymbol(currency.value))

const pagination = computed(() => ({
  total: total.value,
  current: page.value,
  pageSize: limit,
  showTotal: true,
}))

async function fetch() {
  setLoading(true)
  try {
    const res = await usageApi.attribution({
      by: dim.value,
      days: props.days,
      limit,
      page: page.value,
    })
    rows.value = res.data ?? []
    currency.value = res.currency
    total.value = res.pagination?.total ?? 0
  } catch {
    rows.value = []
    total.value = 0
  } finally {
    setLoading(false)
  }
}

function onDimChange() {
  page.value = 1
  fetch()
}

function onPage(p: number) {
  page.value = p
  fetch()
}

watch(
  () => props.days,
  () => {
    page.value = 1
    fetch()
  },
)

onMounted(fetch)
</script>

<style scoped lang="less">
.attribution-panel {
  .muted {
    color: var(--color-text-4);
  }
}
</style>
