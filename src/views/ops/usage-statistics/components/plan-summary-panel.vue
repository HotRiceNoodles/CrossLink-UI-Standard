<template>
  <a-card v-if="pools.length" class="general-card plan-panel">
    <template #title>
      <a-space :size="8">
        <span>{{ t('usageStat.planTitle') }}</span>
        <a-tooltip :content="t('usageStat.planTip')">
          <icon-info-circle style="color: var(--color-text-4)" />
        </a-tooltip>
      </a-space>
    </template>
    <template #extra>
      <span class="plan-window">
        {{ t('usageStat.planWindow', [formatTime(from), formatTime(to)]) }}
      </span>
    </template>

    <a-table :data="pools" :pagination="false" row-key="provider_id" size="small">
      <template #columns>
        <a-table-column :title="t('ops.provider')" :width="140">
          <template #cell="{ record }">
            <span style="font-weight: 600">{{ record.provider_name }}</span>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planAccounts')" :width="110" align="center">
          <template #cell="{ record }">
            {{ record.accounts.enabled }}/{{ record.accounts.total }}
            <a-tag v-if="record.accounts.cooling_down > 0" color="blue" size="small">
              {{ t('usageStat.planCooling', [record.accounts.cooling_down]) }}
            </a-tag>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planTraffic')" :width="170" align="center">
          <template #cell="{ record }">
            <span class="in-plan">{{ record.in_plan_requests }}</span>
            <span class="muted">/</span>
            <span>{{ record.requests }}</span>
            <a-tooltip :content="t('usageStat.planTrafficTip')">
              <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
            </a-tooltip>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planOverflowRate')" :width="120" align="center">
          <template #cell="{ record }">
            <a-tag
              :color="
                record.overflow_rate >= 0.2 ? 'red' : record.overflow_rate > 0 ? 'orange' : 'green'
              "
              size="small"
            >
              {{ (record.overflow_rate * 100).toFixed(1) }}%
            </a-tag>
            <div class="muted small">{{ record.overflow_requests }}</div>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planRoi')" :width="170" align="center">
          <template #cell="{ record }">
            <div>
              {{ symbol }}{{ record.overflow_cost.toFixed(2) }}
              <span class="muted">/ {{ symbol }}{{ record.monthly_fee.toFixed(2) }}</span>
            </div>
            <div class="muted small">
              <a-tooltip :content="t('usageStat.planRoiTip')">
                <span>
                  {{ t('usageStat.planRoiLabel') }}:
                  {{
                    record.monthly_fee > 0
                      ? `${((record.overflow_cost / record.monthly_fee) * 100).toFixed(0)}%`
                      : '-'
                  }}
                </span>
              </a-tooltip>
            </div>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planAffinity')" :width="100" align="center">
          <template #cell="{ record }">
            <a-tooltip
              :content="
                t('usageStat.planAffinityTip', [record.affinity.hits, record.affinity.misses])
              "
            >
              <span>{{ (record.affinity.hit_rate * 100).toFixed(1) }}%</span>
            </a-tooltip>
          </template>
        </a-table-column>
        <a-table-column :title="t('usageStat.planPromptCache')" :width="100" align="center">
          <template #cell="{ record }">
            {{ (record.prompt_cache.hit_rate * 100).toFixed(1) }}%
          </template>
        </a-table-column>
      </template>
    </a-table>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { usageApi } from '@/api/usage'
import { formatTime } from '@/utils/format'
import { getCurrencySymbol } from '@/utils/currency'
import type { PlanPoolSummaryRow } from '@/types'

const props = defineProps<{
  startDate?: string
  endDate?: string
  currency?: string
}>()

const { t } = useI18n()

const pools = ref<PlanPoolSummaryRow[]>([])
const from = ref('')
const to = ref('')
const loading = ref(false)

const symbol = computed(() => getCurrencySymbol(props.currency))

async function fetch() {
  loading.value = true
  try {
    const res = await usageApi.planSummary({
      start_date: props.startDate,
      end_date: props.endDate,
    })
    pools.value = res.data?.pools ?? []
    from.value = res.data?.from ?? ''
    to.value = res.data?.to ?? ''
  } catch {
    pools.value = []
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.startDate, props.endDate],
  () => fetch(),
)

onMounted(fetch)
void loading.value
</script>

<style scoped lang="less">
.plan-panel {
  .plan-window {
    color: var(--color-text-3);
    font-size: 12px;
  }

  .in-plan {
    color: rgb(var(--green-6));
    font-weight: 600;
  }

  .muted {
    color: var(--color-text-4);
    font-size: 12px;
  }

  .small {
    font-size: 11px;
  }
}
</style>
