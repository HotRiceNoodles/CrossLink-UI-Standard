<template>
  <a-card class="provider-card">
    <div class="card-header">
      <div class="card-header-left">
        <span class="expand-toggle" @click="toggleExpand">
          <icon-up v-if="expanded" />
          <icon-down v-else />
        </span>
        <span class="provider-badge" :style="{ background: providerColor }"></span>
        <span class="provider-name">{{ provider.display_name }}</span>
        <a-tag size="small">{{ adapter?.display_name || provider.adapter_type }}</a-tag>
        <!-- 套餐池供应商标识:一眼区分两种接入形态 -->
        <a-tag v-if="planModeOn" color="arcoblue" size="small">
          {{ t('provider.planModeOn') }}
        </a-tag>
        <a-tag :color="provider.status === 1 ? 'green' : 'red'" size="small">
          {{ provider.status === 1 ? t('common.enabled') : t('common.disabled') }}
        </a-tag>
        <icon-check-circle-fill v-if="probeStatus === 'success'" class="probe-icon probe-ok" />
        <icon-close-circle-fill v-else-if="probeStatus === 'fail'" class="probe-icon probe-fail" />
        <span class="model-count">{{ t('provider.connectedModels', [models.length]) }}</span>
      </div>
      <div class="card-header-right">
        <a-button type="text" size="small" @click="emit('add-model', provider)">
          <template #icon><icon-plus /></template>
          {{ t('provider.addModel') }}
        </a-button>
        <a-button
          type="text"
          size="small"
          :loading="testingId === provider.id"
          @click="emit('test', provider)"
        >
          {{ t('provider.probeConnectivity') }}
        </a-button>
        <a-button type="text" size="small" @click="emit('edit-provider', provider)">
          {{ t('common.edit') }}
        </a-button>
        <a-dropdown trigger="hover">
          <a-button type="text" size="small">
            <template #icon><icon-more /></template>
          </a-button>
          <template #content>
            <a-doption @click="emit('remote-models', provider)">
              {{ t('provider.remoteModels') }}
            </a-doption>
            <!-- 套餐池管理只对经套餐池创建(plan_mode 开启)的供应商显示——
                 普通供应商不展示,避免把两种管理方式混在一个入口 -->
            <a-doption v-if="planModeOn" @click="emit('account-pool', provider)">
              {{ t('planPool.menuEntry') }}
            </a-doption>
            <a-doption @click="emit('delete-provider', provider)">
              <span style="color: rgb(var(--danger-6))">{{ t('provider.deleteProvider') }}</span>
            </a-doption>
          </template>
        </a-dropdown>
      </div>
    </div>

    <div v-if="provider.base_url" class="card-meta">
      <span class="meta-label">{{ t('provider.apiUrl') }}</span>
      <span class="meta-value">{{ provider.base_url }}</span>
    </div>

    <!-- 关键 extra_config 项（版本/协议等运营语义，调优键不在此展示） -->
    <div v-if="keyExtraTags.length" class="card-meta">
      <span class="meta-label">{{ t('provider.cardKeyConfig') }}</span>
      <span class="meta-value extra-tags">
        <a-tag v-for="tag in keyExtraTags" :key="tag.label" size="small">
          {{ tag.label }}: {{ tag.value }}
        </a-tag>
      </span>
    </div>

    <div v-show="expanded">
      <a-table
        v-if="models.length > 0"
        :data="models"
        :pagination="false"
        row-key="id"
        size="small"
        :bordered="false"
      >
        <template #columns>
          <a-table-column :title="t('provider.modelTableName')" :width="160">
            <template #cell="{ record }">
              <span style="font-weight: 600">{{ record.model_name }}</span>
              <a-tag v-if="record.modality" size="small" color="cyan">
                {{ t(`model.modality_${record.modality}`) || record.modality }}
              </a-tag>
            </template>
          </a-table-column>

          <a-table-column :title="t('provider.modelTableCallName')" :width="140">
            <template #cell="{ record }">
              <span class="mono-text">{{ record.provider_model }}</span>
            </template>
          </a-table-column>

          <a-table-column :title="t('common.status')" :width="70" align="center">
            <template #cell="{ record }">
              <a-tag :color="record.status === 1 ? 'green' : 'red'" size="small">
                {{ record.status === 1 ? t('common.enabled') : t('common.disabled') }}
              </a-tag>
            </template>
          </a-table-column>

          <a-table-column
            :title="t('provider.modelTableWeight')"
            :width="70"
            align="right"
            data-index="weight"
          />
          <a-table-column
            :title="t('provider.modelTablePriority')"
            :width="70"
            align="right"
            data-index="priority"
          />

          <!-- 价格按每百万 Token 展示；接口返回的是每千单价，换算在 formatPricePerMillion -->
          <a-table-column :width="110" align="right">
            <template #title>
              <span class="price-col-title">
                <span>{{ t('provider.modelTableInputPrice') }}</span>
                <span class="price-col-unit">{{ t('common.pricePerMillionUnit') }}</span>
              </span>
            </template>
            <template #cell="{ record }">
              {{ formatPricePerMillion(record.input_price, props.platformCurrency) }}
            </template>
          </a-table-column>

          <a-table-column :width="110" align="right">
            <template #title>
              <span class="price-col-title">
                <span>{{ t('provider.modelTableOutputPrice') }}</span>
                <span class="price-col-unit">{{ t('common.pricePerMillionUnit') }}</span>
              </span>
            </template>
            <template #cell="{ record }">
              {{ formatPricePerMillion(record.output_price, props.platformCurrency) }}
            </template>
          </a-table-column>

          <a-table-column
            :title="t('provider.modelTableRoutingStrategy')"
            :width="100"
            align="center"
          >
            <template #cell="{ record }">
              <a-tag :color="getStrategyColor(record.routing_strategy)" size="small">
                {{ getStrategyLabel(record.routing_strategy) }}
              </a-tag>
            </template>
          </a-table-column>

          <!-- 操作列按最长的语言定宽（德语 Bearbeiten + Löschen）；再窄英文会从单词中间折行 -->
          <a-table-column :title="t('common.actions')" :width="180">
            <template #cell="{ record }">
              <a-space class="model-actions" :size="8">
                <a-link @click="emit('edit-model', record, provider)">
                  {{ t('common.edit') }}
                </a-link>
                <a-link status="danger" @click="emit('delete-model', record)">
                  {{ t('common.delete') }}
                </a-link>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>

      <EmptyState v-else :desc="t('provider.noModels')" />
    </div>
  </a-card>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '@/components/empty-state.vue'
import { colorFromName } from '@/utils/palette'
import { formatPricePerMillion } from '@/utils/price'
import type { Provider, ProviderModel, Adapter } from '@/types'

const { t } = useI18n()

interface Props {
  provider: Provider
  models: ProviderModel[]
  adapter?: Adapter
  testingId: number | null
  probeStatus?: 'success' | 'fail' | 'testing'
  /** 部署唯一结算币种（单币种设计；空 = 未知回落默认符号） */
  platformCurrency?: string
}

interface Emits {
  (e: 'test', provider: Provider): void
  (e: 'edit-provider', provider: Provider): void
  (e: 'delete-provider', provider: Provider): void
  (e: 'add-model', provider: Provider): void
  (e: 'remote-models', provider: Provider): void
  (e: 'account-pool', provider: Provider): void
  (e: 'edit-model', model: ProviderModel, provider: Provider): void
  (e: 'delete-model', model: ProviderModel): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const expanded = ref(true)

// 已开启计划池的供应商在菜单上带标记;未开启也可进入(开启引导在管理面)
const planModeOn = computed(() => props.provider.extra_config?.plan_mode === true)

function toggleExpand() {
  expanded.value = !expanded.value
}

const providerColor = computed(() => colorFromName(props.provider.display_name))

// 卡片只展示有运营语义的白名单键；值缺失或被后端打码（"***"）则不显示
const extraTagWhitelist: { key: string; labelKey: string }[] = [
  { key: 'api_version', labelKey: 'provider.cardApiVersion' },
  { key: 'api_protocol', labelKey: 'provider.cardApiProtocol' },
  { key: 'sampling_policy', labelKey: 'provider.cardSamplingPolicy' },
]

const keyExtraTags = computed(() => {
  const config = props.provider.extra_config ?? {}
  return extraTagWhitelist
    .filter((w) => {
      const v = config[w.key]
      return v !== undefined && v !== null && v !== '' && v !== '***'
    })
    .map((w) => ({ label: t(w.labelKey), value: String(config[w.key]) }))
})

// 策略是配置维度而非状态，避开与「启用=绿/异常=红」的状态色语义
const strategyColorMap: Record<string, string> = {
  weighted_random: '#1D4ED8',
  round_robin: '#D91AD9',
  least_latency: '#0FC6C2',
  least_cost: '#FF7D00',
  canary: '#722ED1',
  least_busy: '#F77234',
}

function getStrategyLabel(key: string): string {
  const strategyKeys: Record<string, string> = {
    weighted_random: 'strategy.weighted_random',
    round_robin: 'strategy.round_robin',
    least_latency: 'strategy.least_latency',
    least_cost: 'strategy.least_cost',
    canary: 'strategy.canary',
    least_busy: 'strategy.least_busy',
  }
  return strategyKeys[key] ? t(strategyKeys[key]) : key
}

function getStrategyColor(key: string): string {
  return strategyColorMap[key] ?? '#86909C'
}
</script>

<style scoped lang="less">
// 这张表是自动布局：列宽会被其它列的最小内容宽度挤占（操作列放宽后英文
// Output Price 就折成了两行，窄屏下「优先级」同理）。表头一律不折行，
// 浏览器就会保证每列至少容得下自己的表头；放不下时整表横向滚动。
.provider-card :deep(.arco-table-th) {
  white-space: nowrap;
}

// 价格列表头：名称 + 单位两行，单位用小字弱化
.price-col-title {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.3;
}

// 操作列：两个链接各占一行，任何语言都不从单词中间折行
.model-actions {
  white-space: nowrap;
}

.price-col-unit {
  font-size: 11px;
  font-weight: 400;
  color: var(--color-text-4);
  white-space: nowrap;
}
.provider-card {
  margin-bottom: 16px;

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .expand-toggle {
    cursor: pointer;
    color: var(--color-text-3);
    font-size: 14px;
    display: inline-flex;
    align-items: center;
    padding: 2px;
    border-radius: 2px;
    transition:
      color 0.2s,
      background-color 0.2s;

    &:hover {
      color: var(--color-text-1);
      background-color: var(--color-fill-2);
    }
  }

  .card-header-left {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .provider-badge {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .provider-name {
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-1);
  }

  .probe-icon {
    font-size: 16px;
  }

  .probe-ok {
    color: #00b42a;
  }

  .probe-fail {
    color: #f53f3f;
  }

  .model-count {
    font-size: 13px;
    color: var(--color-text-3);
  }

  .card-header-right {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .card-meta {
    font-size: 13px;
    color: var(--color-text-3);
    margin-bottom: 12px;

    .meta-label {
      margin-inline-end: 8px;
    }

    .meta-value {
      font-family: var(--cl-font-mono);
    }

    .extra-tags {
      display: inline-flex;
      gap: 4px;
      font-family: var(--cl-font-mono);
    }
  }

  .mono-text {
    font-family: var(--cl-font-mono);
    color: var(--color-text-3);
    font-size: 13px;
  }
}
</style>
