<template>
  <a-collapse
    v-if="hasCensus"
    :bordered="false"
    :default-active-key="[]"
    class="unknown-params-collapse"
  >
    <a-collapse-item key="census" :header="t('unknownParams.title')">
      <template #extra>
        <span class="census-total">{{ t('unknownParams.total', [summary?.total ?? 0]) }}</span>
      </template>
      <div class="census-tip">{{ t('unknownParams.tip') }}</div>
      <a-table
        :data="summary?.params ?? []"
        :pagination="false"
        row-key="name"
        size="small"
        :scroll="{ x: 760, y: 320 }"
      >
        <template #columns>
          <a-table-column :title="t('unknownParams.colName')" :width="200" ellipsis tooltip>
            <template #cell="{ record }">
              <span class="mono">{{ record.name }}</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('unknownParams.colKind')" :width="90" align="center">
            <template #cell="{ record }">
              <a-tag :color="record.kind === 'beta' ? 'purple' : 'cyan'" size="small">
                {{
                  record.kind === 'beta'
                    ? t('unknownParams.kindBeta')
                    : t('unknownParams.kindParam')
                }}
              </a-tag>
            </template>
          </a-table-column>
          <a-table-column :title="t('unknownParams.colShape')" :width="80" align="center">
            <template #cell="{ record }">
              <span class="mono">{{ record.shape }}</span>
            </template>
          </a-table-column>
          <a-table-column
            :title="t('unknownParams.colSeen')"
            data-index="seen"
            :width="80"
            align="right"
          />
          <a-table-column :title="t('unknownParams.colForwarded')" :width="90" align="right">
            <template #cell="{ record }">
              <span v-if="record.forwarded">{{ record.forwarded }}</span>
              <span v-else class="muted">0</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('unknownParams.colStripped')" :width="90" align="right">
            <template #cell="{ record }">
              <span v-if="record.stripped">{{ record.stripped }}</span>
              <span v-else class="muted">0</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('unknownParams.colRefused')" :width="90" align="right">
            <template #cell="{ record }">
              <span v-if="record.refused">{{ record.refused }}</span>
              <span v-else class="muted">0</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('unknownParams.colRejected')" :width="130" align="right">
            <template #cell="{ record }">
              <template v-if="record.rejected">
                {{ record.rejected }}
                <a-tooltip v-if="record.rejected_by?.length" :content="rejectedTooltip(record)">
                  <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
                </a-tooltip>
              </template>
              <span v-else class="muted">0</span>
            </template>
          </a-table-column>
        </template>
        <template #empty>
          <span class="muted">{{ t('unknownParams.empty') }}</span>
        </template>
      </a-table>
    </a-collapse-item>
  </a-collapse>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import request from '@/api/interceptor'
import type { ApiResponse } from '@/types'

// GET /gateway/unknown-params?days=7 — 只读诊断,无 RequireAction
interface CensusRejection {
  provider: string
  model: string
  count: number
}

interface CensusItem {
  name: string
  kind: 'param' | 'beta' | string
  shape: string
  seen: number
  forwarded: number
  stripped: number
  refused: number
  rejected: number
  rejected_by?: CensusRejection[]
  last_seen: number
}

interface CensusSummary {
  days: number
  total: number
  params: CensusItem[]
}

type CensusResponse = ApiResponse<CensusSummary>

const { t } = useI18n()
const summary = ref<CensusSummary | null>(null)
const hasCensus = computed(() => (summary.value?.total ?? 0) > 0)

async function fetchCensus() {
  try {
    const res = await request.get('/gateway/unknown-params', { params: { days: 7 } })
    summary.value = (res.data as CensusResponse).data ?? null
  } catch {
    // 无 Redis 时普查为空;读取失败不阻塞日志页
    summary.value = null
  }
}

function rejectedTooltip(record: CensusItem): string {
  return (record.rejected_by ?? [])
    .map((r) => `${r.provider}${r.model ? ` / ${r.model}` : ''}: ×${r.count}`)
    .join('\n')
}

onMounted(fetchCensus)
</script>

<style scoped lang="less">
.unknown-params-collapse {
  margin-bottom: 12px;

  .census-total {
    color: var(--color-text-3);
    font-size: 12px;
  }

  .census-tip {
    margin-bottom: 8px;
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
}
</style>
