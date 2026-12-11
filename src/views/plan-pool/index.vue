<template>
  <div class="plan-pool-page">
    <!-- 供应商选择:计划池按供应商组织 -->
    <a-card class="general-card">
      <template #title>
        <div class="page-head">
          <span class="page-title">{{ t('planPool.title') }}</span>
          <span class="page-subtitle">{{ t('planPool.subtitle') }}</span>
        </div>
      </template>
      <a-space fill style="width: 100%">
        <a-select
          :model-value="selectedId"
          :placeholder="t('planPool.pickProvider')"
          allow-search
          allow-clear
          style="width: 320px"
          :loading="providersLoading"
          @change="onSelect"
        >
          <a-option v-for="p in providers" :key="p.id" :value="p.id" :label="providerLabel(p)" />
        </a-select>
        <a-button size="small" @click="fetchProviders">
          <template #icon><icon-refresh /></template>
          {{ t('common.refresh') }}
        </a-button>
      </a-space>
    </a-card>

    <template v-if="selected">
      <!-- 计划池配置(plan_mode 总开关与路由参数;独立保存,不碰供应商接入信息) -->
      <PlanConfigCard :provider="selected" @saved="onPlanSaved" />

      <!-- 账号池(plan_mode 关闭时后端拒绝,面板提示先开启) -->
      <AccountPoolPanel
        :key="selected.id"
        :visible="true"
        :provider="selected"
        @models-synced="fetchProviders"
      />
    </template>

    <a-card v-else class="general-card">
      <EmptyState :desc="t('planPool.empty')" />
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { providerApi } from '@/api/provider'
import { useLoading } from '@/hooks/loading'
import EmptyState from '@/components/empty-state.vue'
import type { Provider } from '@/types'
import PlanConfigCard from './components/plan-config-card.vue'
import AccountPoolPanel from './components/account-pool-panel.vue'

const { t } = useI18n()
const { loading: providersLoading, setLoading } = useLoading()

const providers = ref<Provider[]>([])
const selectedId = ref<number | undefined>(undefined)

const selected = computed(() => providers.value.find((p) => p.id === selectedId.value) ?? null)

function providerLabel(p: Provider): string {
  const base = p.display_name || p.name
  return p.extra_config?.plan_mode === true ? `${base} · ${t('provider.planModeOn')}` : base
}

async function fetchProviders() {
  setLoading(true)
  try {
    const res = await providerApi.list()
    providers.value = res.data ?? []
    // 选中行可能在列表刷新后消失(删除);回落到首个已开启计划池的供应商
    if (selectedId.value != null && !selected.value) {
      selectedId.value = providers.value.find((p) => p.extra_config?.plan_mode === true)?.id
    }
  } catch {
    providers.value = []
  } finally {
    setLoading(false)
  }
}

function onSelect(id: number | string | undefined) {
  selectedId.value = typeof id === 'number' ? id : undefined
}

/** 计划配置保存后:刷新供应商行(标签/选中行状态) */
async function onPlanSaved() {
  await fetchProviders()
}

onMounted(fetchProviders)
</script>

<style scoped lang="less">
.plan-pool-page {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .page-head {
    display: flex;
    flex-direction: column;

    .page-subtitle {
      color: var(--color-text-3);
      font-size: 12px;
      font-weight: 400;
    }
  }
}
</style>
