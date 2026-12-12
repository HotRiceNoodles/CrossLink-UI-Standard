<template>
  <a-card class="general-card attention-card" :title="t('dashboard.section.attention')">
    <a-spin :loading="loading" style="width: 100%">
      <div v-if="!loading && !items.length" class="all-clear">
        <icon-check-circle-fill class="clear-icon" />
        <span>{{ t('dashboard.attention.allClear') }}</span>
      </div>
      <ul v-else class="attention-list">
        <li
          v-for="item in visibleItems"
          :key="item.key"
          class="attention-row"
          :class="{ clickable: !!item.action }"
          :role="item.action ? 'button' : undefined"
          :tabindex="item.action ? 0 : undefined"
          @click="item.action?.()"
          @keydown.enter.prevent="item.action?.()"
        >
          <icon-exclamation-circle class="row-icon" :class="iconClass(item)" />
          <span class="row-text">{{ item.text }}</span>
          <a-button
            v-if="item.kind === 'circuit'"
            type="text"
            size="mini"
            @click.stop="emit('reset-circuit', item.circuit!)"
          >
            {{ t('dashboard.attention.resetCircuit') }}
          </a-button>
        </li>
        <li v-if="hiddenCount > 0" class="attention-more">
          {{ t('dashboard.attention.more', { n: hiddenCount }) }}
        </li>
      </ul>
    </a-spin>
  </a-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { IconCheckCircleFill, IconExclamationCircle } from '@arco-design/web-vue/es/icon'
import { SETUP_REOPEN_EVENT } from '@/composables/use-system-setup'
import { useUserStore } from '@/store/modules/user'
import type { ProviderCircuit } from '@/types'
import type { ReadinessCheck } from '@/types/readiness'
import type { BudgetAttention } from '../composables/attention'

const props = withDefaults(
  defineProps<{
    /** Open/half-open circuits from /providers/health (already unrolled). */
    circuits?: ProviderCircuit[]
    /** Budget attentions, pre-sorted by ratio desc (collectBudgetAttentions). */
    budgets?: BudgetAttention[]
    /** Readiness checks pre-filtered to danger/warn (collectReadinessAttentions). */
    readiness?: ReadinessCheck[]
    loading?: boolean
  }>(),
  { circuits: () => [], budgets: () => [], readiness: () => [], loading: false },
)

const emit = defineEmits<{
  'reset-circuit': [circuit: ProviderCircuit]
}>()

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()

/** Priority: circuits > budgets > readiness danger > readiness warn;
 *  within a class the passed-in order is preserved. */
type AttentionKind = 'circuit' | 'budget' | 'readiness'

interface AttentionItem {
  key: string
  kind: AttentionKind
  text: string
  severity: 'danger' | 'warn'
  circuit?: ProviderCircuit
  action?: () => void
}

const MAX_ITEMS = 5

const items = computed<AttentionItem[]>(() => {
  const list: AttentionItem[] = []

  for (const c of props.circuits) {
    // model === '' means account-level circuit — reuse the provider page's label.
    const model = c.model || t('provider.circuitAccountLevel')
    list.push({
      key: `circuit-${c.provider}-${c.model}`,
      kind: 'circuit',
      severity: 'danger',
      circuit: c,
      text: t('dashboard.attention.circuitItem', { provider: c.provider, model }),
    })
  }

  for (const b of props.budgets) {
    list.push({
      key: `budget-${b.keyId}`,
      kind: 'budget',
      severity: 'warn',
      text: t('dashboard.attention.budgetItem', {
        name: b.keyName,
        period: t(`dashboard.attention.period.${b.period}`),
        // Unclamped: an overspent key shows its real ratio (e.g. 120%).
        pct: Math.round(b.ratio * 100),
      }),
      action: () => router.push({ name: 'key' }),
    })
  }

  for (const severity of ['danger', 'warn'] as const) {
    for (const check of props.readiness) {
      if (check.severity !== severity) continue
      list.push({
        key: `readiness-${check.id}`,
        kind: 'readiness',
        severity,
        text: t(check.title_key),
        action: fixAction(check),
      })
    }
  }

  return list
})

const visibleItems = computed(() => items.value.slice(0, MAX_ITEMS))
const hiddenCount = computed(() => Math.max(0, items.value.length - MAX_ITEMS))

function fixAction(check: ReadinessCheck): (() => void) | undefined {
  if (check.fix_action === 'open_wizard') {
    // Same gate as doctor-tab's canSetup: reopening the wizard writes system
    // config, so users without system:update only see the plain text row.
    if (!userStore.hasPermission('system:update')) return undefined
    return () => window.dispatchEvent(new CustomEvent(SETUP_REOPEN_EVENT))
  }
  if (check.fix_action === 'open_settings') {
    return () => router.push({ name: 'settings' })
  }
  return undefined
}

function iconClass(item: AttentionItem): string {
  return item.severity === 'danger' ? 'icon-danger' : 'icon-warn'
}
</script>

<style scoped lang="less">
.attention-card {
  height: 100%;
}

.attention-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.attention-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-fill-2);
  font-size: 13px;

  &:last-of-type {
    border-bottom: none;
  }
}

.clickable {
  cursor: pointer;

  &:hover {
    background-color: var(--color-fill-1);
  }

  &:focus-visible {
    outline: 2px solid rgb(var(--cl-primary-6));
    outline-offset: -2px;
    border-radius: 2px;
  }
}

.row-icon {
  flex-shrink: 0;
}

.icon-danger {
  color: rgb(var(--red-6));
}

.icon-warn {
  color: rgb(var(--orange-6));
}

.row-text {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--color-text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.attention-more {
  padding: 6px 0 0;
  font-size: 12px;
  color: var(--color-text-3);
}

.all-clear {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px 16px;
  color: var(--color-text-3);
  font-size: 13px;

  .clear-icon {
    font-size: 32px;
    color: rgb(var(--green-6));
  }
}
</style>
