<template>
  <a-card class="general-card provider-health-panel">
    <template #title>
      <a-space>
        <span>{{ t('dashboard.providerHealth') }}</span>
        <a-tag v-if="circuits.length" color="orangered" size="small">
          {{ circuits.length }}
        </a-tag>
      </a-space>
    </template>

    <!-- providers null = 健康层未返回（首屏骨架已挡住大多数场景） -->
    <EmptyState v-if="providers !== null && providers.length === 0" :desc="t('dashboard.noData')" />

    <ul v-else class="ph-list">
      <li v-for="p in rows" :key="p.id" class="ph-item" :class="{ 'ph-disabled': p.disabled }">
        <div
          class="ph-row"
          role="button"
          tabindex="0"
          @click="goProvider"
          @keydown.enter.prevent="goProvider"
        >
          <span class="ph-dot" :class="`ph-dot--${p.level}`" />
          <span class="ph-name" :title="p.name">{{ p.displayName }}</span>
          <span class="ph-adapter mono">{{ p.adapterType }}</span>
          <a-tag v-if="p.disabled" color="gray" size="small">{{ t('common.disabled') }}</a-tag>
          <span v-if="p.circuitCount" class="ph-circuit-count">
            {{ t('dashboard.activeCircuits') }} {{ p.circuitCount }}
          </span>
        </div>

        <!-- 熔断明细：model + 状态 + 恢复倒计时 + 强制闭合 -->
        <ul v-if="p.circuits.length" class="ph-circuits">
          <li v-for="c in p.circuits" :key="`${c.provider}/${c.model}`" class="ph-circuit">
            <span v-if="c.model" class="mono ph-circuit-model">{{ c.model }}</span>
            <a-tag v-else color="gray" size="small">
              {{ t('provider.circuitAccountLevel') }}
            </a-tag>
            <a-tag :color="c.state === 'open' ? 'red' : 'orange'" size="small">
              {{ c.state === 'open' ? t('provider.circuitOpen') : t('provider.circuitHalfOpen') }}
            </a-tag>
            <span class="ph-recover">
              {{
                c.state === 'half_open'
                  ? t('provider.circuitProbing')
                  : t('provider.circuitSeconds', [c.recover_in_seconds])
              }}
            </span>
            <a-popconfirm
              v-if="canReset"
              :content="t('provider.circuitResetConfirm')"
              type="warning"
              @ok="emit('reset-circuit', c)"
            >
              <a-button type="text" size="mini" @click.stop>
                {{ t('provider.circuitReset') }}
              </a-button>
            </a-popconfirm>
          </li>
        </ul>
      </li>
    </ul>
  </a-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import EmptyState from '@/components/empty-state.vue'
import { useUserStore } from '@/store'
import type { Provider, ProviderCircuit } from '@/types'

type ProviderLevel = 'ok' | 'half_open' | 'open' | 'disabled'

interface ProviderRow {
  id: number
  name: string
  displayName: string
  adapterType: string
  level: ProviderLevel
  disabled: boolean
  circuitCount: number
  circuits: ProviderCircuit[]
}

const props = defineProps<{
  /** null = 未加载（健康层未返回时不渲染列表） */
  providers: Provider[] | null
  circuits: ProviderCircuit[]
}>()

const emit = defineEmits<{ 'reset-circuit': [circuit: ProviderCircuit] }>()

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()

const canReset = computed(() => userStore.hasPermission('provider:update'))

/**
 * 供应商行排序即健康优先级：open > half_open > 停用 > 正常；
 * 熔断明细按 state open 优先。与供应商页/健康带的三档口径保持一致。
 */
const LEVEL_ORDER: Record<ProviderLevel, number> = { open: 0, half_open: 1, disabled: 2, ok: 3 }

const rows = computed<ProviderRow[]>(() => {
  if (!props.providers) return []
  const byProvider = new Map<string, ProviderCircuit[]>()
  for (const c of props.circuits) {
    const list = byProvider.get(c.provider) ?? []
    list.push(c)
    byProvider.set(c.provider, list)
  }
  return (
    props.providers
      .map((p) => {
        const cs = (byProvider.get(p.name) ?? [])
          .slice()
          .sort((a, b) => (a.state === b.state ? 0 : a.state === 'open' ? -1 : 1))
        const disabled = p.status !== 1
        const level: ProviderLevel = disabled
          ? 'disabled'
          : cs.some((c) => c.state === 'open')
            ? 'open'
            : cs.length
              ? 'half_open'
              : 'ok'
        return {
          id: p.id,
          name: p.name,
          displayName: p.display_name || p.name,
          adapterType: p.adapter_type,
          level,
          disabled,
          circuitCount: cs.length,
          circuits: cs,
        }
      })
      .sort(
        (a, b) =>
          LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.displayName.localeCompare(b.displayName),
      )
      // 面板空间有限：最多展示 10 家。排序后截断，异常（熔断/停用）供应商始终优先可见
      .slice(0, 10)
  )
})

function goProvider() {
  router.push({ name: 'provider' })
}
</script>

<style scoped lang="less">
.provider-health-panel {
  height: 100%;

  :deep(.arco-card-body) {
    padding-top: 12px;
  }
}

.ph-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ph-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  margin: 0 -8px;
  border-radius: var(--cl-radius-md);
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover,
  &:focus-visible {
    background-color: var(--color-fill-2);
    outline: none;
  }
}

.ph-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;

  &.ph-dot--ok {
    background-color: rgb(var(--green-6));
  }
  &.ph-dot--half_open {
    background-color: rgb(var(--orange-6));
  }
  &.ph-dot--open {
    background-color: rgb(var(--red-6));
  }
  &.ph-dot--disabled {
    background-color: var(--color-text-4);
  }
}

.ph-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 40%;
}

.ph-adapter {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  color: var(--color-text-4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ph-disabled .ph-name {
  color: var(--color-text-3);
}

.ph-circuit-count {
  font-size: 12px;
  color: rgb(var(--red-6));
  white-space: nowrap;
}

// —— 熔断明细 ——
.ph-circuits {
  margin: 0 0 4px 16px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  border-left: 2px solid var(--color-border-2);
  padding-left: 10px;
}

.ph-circuit {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-2);
  min-width: 0;
}

.ph-circuit-model {
  max-width: 40%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ph-recover {
  color: var(--color-text-4);
  white-space: nowrap;
}
</style>
