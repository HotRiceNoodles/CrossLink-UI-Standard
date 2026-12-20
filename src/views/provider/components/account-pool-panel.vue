<template>
  <div class="account-pool-panel">
    <a-spin :loading="loading" style="width: 100%">
      <div class="pool-body">
        <!-- 汇总条 -->
        <div class="pool-summary">
          <a-space wrap :size="12">
            <a-tag>{{ t('provider.poolTotal', [summary.total]) }}</a-tag>
            <a-tag color="green">{{ t('provider.availHealthy', [summary.healthy]) }}</a-tag>
            <a-tag color="gold">{{ t('provider.availSoftLimited', [summary.soft_limited]) }}</a-tag>
            <a-tag color="blue">{{ t('provider.availCoolingDown', [summary.cooling_down]) }}</a-tag>
            <a-tag color="red">{{ t('provider.availAuthInvalid', [summary.auth_invalid]) }}</a-tag>
            <a-tag color="gray">{{ t('provider.availDisabled', [summary.disabled]) }}</a-tag>
          </a-space>
          <a-space>
            <a-button size="small" type="primary" @click="openAccountForm(null)">
              <template #icon><icon-plus /></template>
              {{ t('provider.addAccount') }}
            </a-button>
            <a-button size="small" @click="batchVisible = true">
              {{ t('provider.batchImport') }}
            </a-button>
            <a-button size="small" @click="openSync">
              {{ t('provider.syncModels') }}
            </a-button>
            <a-button size="small" @click="fetch">
              <template #icon><icon-refresh /></template>
            </a-button>
          </a-space>
        </div>

        <a-alert v-if="error" type="error">{{ t('provider.poolLoadFail') }}</a-alert>

        <!-- 账号表。每行可展开:配额明细、extra_headers、连通性探测结果(见 #expand-row) -->
        <a-table
          :data="accounts"
          :pagination="false"
          row-key="id"
          size="small"
          :expandable="accounts.length > 0 ? {} : undefined"
        >
          <template #columns>
            <a-table-column :title="t('provider.accountName')" :width="180">
              <template #cell="{ record }">
                <span style="font-weight: 600">{{ record.name }}</span>
                <span class="mono muted">{{ record.key_prefix }}…</span>
              </template>
            </a-table-column>
            <a-table-column :title="t('provider.planTier')" :width="120" align="center">
              <template #cell="{ record }">
                <a-tag v-if="record.plan_tier" size="small" color="purple">
                  {{ record.plan_tier }}
                </a-tag>
                <span v-else class="muted">-</span>
              </template>
            </a-table-column>
            <a-table-column :title="t('model.weightLabel')" :width="70" align="right">
              <template #cell="{ record }">{{ record.weight }}</template>
            </a-table-column>
            <a-table-column :title="t('model.priorityLabel')" :width="70" align="right">
              <template #cell="{ record }">{{ record.priority }}</template>
            </a-table-column>
            <a-table-column :title="t('common.status')" :width="70" align="center">
              <template #cell="{ record }">
                <a-tag :color="record.status === 1 ? 'green' : 'gray'" size="small">
                  {{ record.status === 1 ? t('common.enabled') : t('common.disabled') }}
                </a-tag>
              </template>
            </a-table-column>
            <a-table-column :title="t('provider.quotaUsage')" :width="120" align="center">
              <template #cell="{ record }">
                <a-tooltip v-if="maxQuotaRatio(record) != null" :content="quotaTooltip(record)">
                  <a-progress
                    :percent="Math.round((maxQuotaRatio(record) ?? 0) * 100)"
                    size="small"
                    :status="
                      (maxQuotaRatio(record) ?? 0) >= 0.9
                        ? 'danger'
                        : (maxQuotaRatio(record) ?? 0) >=
                            (record.quota_config?.soft_threshold || 0.9)
                          ? 'warning'
                          : 'normal'
                    "
                    :show-text="true"
                    style="width: 90px"
                  />
                </a-tooltip>
                <span v-else class="muted">-</span>
              </template>
            </a-table-column>
            <a-table-column :title="t('provider.availability')" :width="110" align="center">
              <template #cell="{ record }">
                <a-tag :color="availabilityColor(record.availability)" size="small">
                  {{ t(`provider.avail_${record.availability}`) || record.availability }}
                </a-tag>
              </template>
            </a-table-column>
            <a-table-column :title="t('provider.cooldown')" :width="130">
              <template #cell="{ record }">
                <a-tooltip
                  v-if="record.cooldown && record.cooldown.remaining_seconds > 0"
                  :content="cooldownTooltip(record)"
                >
                  <a-tag color="blue" size="small">
                    {{ formatCooldown(record.cooldown.remaining_seconds) }}
                  </a-tag>
                </a-tooltip>
                <span v-else class="muted">-</span>
              </template>
            </a-table-column>
            <a-table-column :title="t('provider.lastUsed')" :width="150">
              <template #cell="{ record }">
                {{ record.last_used_at ? formatTime(record.last_used_at) : '-' }}
              </template>
            </a-table-column>
            <a-table-column :title="t('common.actions')" :width="220" fixed="right">
              <template #cell="{ record }">
                <a-space :size="4">
                  <a-button type="text" size="small" @click="openAccountForm(record)">
                    {{ t('common.edit') }}
                  </a-button>
                  <a-button
                    type="text"
                    size="small"
                    :loading="testingId === record.id"
                    @click="testAccount(record)"
                  >
                    {{ t('provider.probeConnectivity') }}
                  </a-button>
                  <a-popconfirm
                    v-if="record.cooldown && record.cooldown.remaining_seconds > 0"
                    :content="t('provider.resetCooldownTip')"
                    type="warning"
                    @ok="resetCooldown(record)"
                  >
                    <a-button type="text" size="small">
                      {{ t('provider.resetCooldown') }}
                    </a-button>
                  </a-popconfirm>
                  <a-popconfirm
                    :content="t('provider.deleteAccountTip')"
                    type="warning"
                    @ok="deleteAccount(record)"
                  >
                    <a-button type="text" size="small" status="danger">
                      {{ t('common.delete') }}
                    </a-button>
                  </a-popconfirm>
                </a-space>
              </template>
            </a-table-column>
          </template>
          <!-- Arco Table renders this row under an account once its expand button is
               clicked. (It has no `expand-cell` slot — under that name this whole
               block was silently never rendered.) -->
          <template #expand-row="{ record }">
            <div class="expand-body">
              <div v-for="w in quotaWindows(record)" :key="w.key" class="quota-line">
                <span class="quota-label">{{ w.label }}:</span>
                <span class="mono">{{ w.requests }}</span>
                <span v-if="w.usage_ratio != null" class="muted">
                  ({{ (w.usage_ratio * 100).toFixed(0) }}%)
                </span>
                <span class="muted">reqs · {{ w.tokens }} tokens</span>
              </div>
              <div v-if="Object.keys(record.extra_headers || {}).length" class="quota-line">
                <span class="quota-label">extra_headers:</span>
                <span class="mono">{{ JSON.stringify(record.extra_headers) }}</span>
              </div>
              <div v-if="testResults[record.id]" class="quota-line test-result">
                <span class="quota-label">{{ t('provider.testResultLabel') }}:</span>
                <a-tag v-if="testResults[record.id].success" color="green" size="small">
                  {{ t('provider.connected') }} · {{ testResults[record.id].latency_ms }}ms
                </a-tag>
                <a-tag v-else color="red" size="small">
                  {{ testErrorLabel(testResults[record.id]) }}
                </a-tag>
              </div>
            </div>
          </template>
          <template #empty>
            <EmptyState :desc="t('provider.poolEmpty')" />
          </template>
        </a-table>
      </div>
    </a-spin>

    <!-- 账号表单(新建/编辑) -->
    <account-form-modal
      v-model:visible="accountFormVisible"
      :provider="provider"
      :editing="editingAccount"
      :presets="presets"
      @saved="onSaved"
    />

    <!-- 批量导入 -->
    <a-modal
      v-model:visible="batchVisible"
      :title="t('provider.batchImport')"
      :width="560"
      :mask-closable="false"
      :ok-loading="batching"
      @ok="submitBatch"
      @cancel="batchVisible = false"
    >
      <a-space direction="vertical" fill style="width: 100%">
        <a-alert type="info">{{ t('provider.batchLinesTip') }}</a-alert>
        <a-textarea
          v-model="batchLines"
          :auto-size="{ minRows: 6, maxRows: 14 }"
          :placeholder="t('provider.batchLinesPh')"
          class="mono"
        />
        <!-- 纯布局用表单：a-form-item 均无 field，也不调用 validate/resetFields；model 只为满足 Arco 必填 prop -->
        <a-form :model="{}" layout="inline">
          <a-form-item :label="t('provider.batchPrefix')">
            <a-input v-model="batchPrefix" placeholder="account" style="width: 160px" />
          </a-form-item>
          <a-form-item :label="t('provider.planTier')">
            <a-input v-model="batchTier" style="width: 140px" />
          </a-form-item>
        </a-form>
        <div v-if="batchResult" class="batch-result">
          <a-alert v-if="batchResult.created" type="success">
            {{ t('provider.batchCreated', [batchResult.created]) }}
          </a-alert>
          <div v-if="batchResult.skipped.length" class="batch-lines">
            {{ t('provider.batchSkipped') }}:
            <div v-for="s in batchResult.skipped" :key="s.line" class="mono">
              L{{ s.line }} {{ s.name || '' }} — {{ s.reason }}
            </div>
          </div>
          <div v-if="batchResult.errors.length" class="batch-lines">
            {{ t('provider.batchErrors') }}:
            <div v-for="e in batchResult.errors" :key="e.line" class="mono">
              L{{ e.line }} — {{ e.error }}
            </div>
          </div>
        </div>
      </a-space>
    </a-modal>

    <!-- 模型批量同步 -->
    <batch-sync-modal
      v-model:visible="syncVisible"
      :provider="provider"
      :remote-models="remoteModels"
      @synced="$emit('models-synced')"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { providerApi } from '@/api/provider'
import { useLoading } from '@/hooks/loading'
import { formatTime } from '@/utils/format'
import EmptyState from '@/components/empty-state.vue'
import type {
  AccountBatchResult,
  AccountPoolSummary,
  AccountQuotaView,
  AccountTestResult,
  PlanPreset,
  Provider,
  ProviderAccount,
  RemoteModelItem,
} from '@/types'
import AccountFormModal from '@/views/provider/components/account-form-modal.vue'
import BatchSyncModal from '@/views/provider/components/batch-sync-modal.vue'

const props = defineProps<{
  visible: boolean
  provider: Provider | null
}>()
defineEmits<{
  'update:visible': [value: boolean]
  'models-synced': []
}>()

const { t } = useI18n()
const { loading, setLoading } = useLoading()

const accounts = ref<ProviderAccount[]>([])
const summary = ref<AccountPoolSummary>({
  total: 0,
  healthy: 0,
  soft_limited: 0,
  cooling_down: 0,
  auth_invalid: 0,
  disabled: 0,
})
const error = ref(false)
const presets = ref<PlanPreset[]>([])
const remoteModels = ref<RemoteModelItem[]>([])

// 测试结果(行内展示)
const testResults = ref<Record<number, AccountTestResult>>({})
const testingId = ref(0)

async function fetch() {
  if (!props.provider) return
  setLoading(true)
  error.value = false
  try {
    const res = await providerApi.accounts(props.provider.id)
    accounts.value = res.data.accounts ?? []
    summary.value = res.data.summary
  } catch (err: unknown) {
    error.value = true
    const e = err as { response?: { status?: number; data?: { error_code?: string } } }
    if (e?.response?.data?.error_code === 'plan_mode_disabled') {
      error.value = false
      Message.warning(t('provider.planModeRequired'))
    }
    accounts.value = []
  } finally {
    setLoading(false)
  }
}

async function loadPresets() {
  if (presets.value.length) return
  try {
    const res = await providerApi.planPresets()
    presets.value = res.data ?? []
  } catch {
    presets.value = []
  }
}

async function loadRemoteModels() {
  if (!props.provider || remoteModels.value.length) return
  try {
    const res = await providerApi.remoteModels(props.provider.id)
    if (res.data.success && res.data.models) remoteModels.value = res.data.models
  } catch {
    remoteModels.value = []
  }
}

watch(
  () => [props.visible, props.provider?.id],
  () => {
    if (props.visible && props.provider) {
      testResults.value = {}
      fetch()
      loadPresets()
      loadRemoteModels()
    }
  },
  { immediate: true },
)

// ---- 配额/冷却辅助 ----
function maxQuotaRatio(record: ProviderAccount): number | null {
  const q = record.quota
  if (!q) return null
  const ratios = [q.w5h, q.week, q.month]
    .map((w) => w.usage_ratio)
    .filter((r): r is number => typeof r === 'number')
  return ratios.length ? Math.max(...ratios) : null
}

function quotaWindows(record: ProviderAccount) {
  const q: AccountQuotaView | null | undefined = record.quota
  if (!q) return []
  return [
    { key: '5h', label: t('provider.quota5h'), ...q.w5h },
    { key: 'week', label: t('provider.quotaWeek'), ...q.week },
    { key: 'month', label: t('provider.quotaMonth'), ...q.month },
  ]
}

function quotaTooltip(record: ProviderAccount): string {
  return quotaWindows(record)
    .map((w) => {
      const ratio = w.usage_ratio
      return ratio == null
        ? `${w.label}: ${w.requests} reqs`
        : `${w.label}: ${w.requests} reqs / ${(ratio * 100).toFixed(0)}%`
    })
    .join('\n')
}

function formatCooldown(seconds: number): string {
  if (seconds >= 3600) return `${Math.ceil(seconds / 3600)}h`
  if (seconds >= 60) return `${Math.ceil(seconds / 60)}m`
  return `${seconds}s`
}

function cooldownTooltip(record: ProviderAccount): string {
  const cd = record.cooldown
  if (!cd) return ''
  const cls = t(`provider.cooldown_${cd.class}`) || cd.class
  return `${cls}(${cd.source}) · ${cd.reason}\n${formatTime(cd.until)}`
}

function availabilityColor(a: string): string {
  const map: Record<string, string> = {
    healthy: 'green',
    soft_limited: 'gold',
    hard_limited: 'orange',
    cooling_down: 'blue',
    auth_invalid: 'red',
    disabled: 'gray',
  }
  return map[a] || 'blue'
}

// ---- 单账号操作 ----
async function testAccount(record: ProviderAccount) {
  testingId.value = record.id
  try {
    const res = await providerApi.testAccount(props.provider!.id, record.id)
    testResults.value = { ...testResults.value, [record.id]: res.data }
    if (!res.data.success) Message.warning(testErrorLabel(res.data))
  } catch {
    Message.error(t('common.operationFail'))
  } finally {
    testingId.value = 0
  }
}

function testErrorLabel(r: AccountTestResult): string {
  if (r.reason === 'no_active_account') return t('provider.reasonNoActiveAccount')
  if (r.reason === 'all_accounts_cooling_down') return t('provider.reasonAllCooling')
  if (r.reason === 'secret_resolve_failed') return t('provider.reasonSecretResolve')
  return r.error || t('provider.connectFail')
}

async function resetCooldown(record: ProviderAccount) {
  try {
    await providerApi.resetAccountCooldown(props.provider!.id, record.id)
    Message.success(t('common.updateSuccess'))
    await fetch()
  } catch {
    Message.error(t('common.operationFail'))
  }
}

async function deleteAccount(record: ProviderAccount) {
  try {
    await providerApi.deleteAccount(props.provider!.id, record.id)
    Message.success(t('common.deleteSuccess'))
    await fetch()
  } catch {
    Message.error(t('common.deleteFail'))
  }
}

// ---- 账号表单 ----
const accountFormVisible = ref(false)
const editingAccount = ref<ProviderAccount | null>(null)

function openAccountForm(record: ProviderAccount | null) {
  editingAccount.value = record
  accountFormVisible.value = true
}

function onSaved() {
  accountFormVisible.value = false
  fetch()
}

// ---- 批量导入 ----
const batchVisible = ref(false)
const batchLines = ref('')
const batchPrefix = ref('account')
const batchTier = ref('')
const batching = ref(false)
const batchResult = ref<AccountBatchResult | null>(null)

async function submitBatch() {
  if (!props.provider || !batchLines.value.trim()) {
    Message.warning(t('provider.batchLinesPh'))
    return
  }
  batching.value = true
  batchResult.value = null
  try {
    const res = await providerApi.batchCreateAccounts(props.provider.id, {
      lines: batchLines.value,
      default_name_prefix: batchPrefix.value.trim() || undefined,
      plan_tier: batchTier.value.trim() || undefined,
    })
    batchResult.value = res.data
    if (res.data.created) await fetch()
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    batching.value = false
  }
}

// ---- 模型同步 ----
const syncVisible = ref(false)

function openSync() {
  syncVisible.value = true
}
</script>

<style scoped lang="less">
.pool-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pool-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.mono {
  font-family: var(--cl-font-mono);
  font-size: 12px;
}

.muted {
  color: var(--color-text-4);
  margin-inline-start: 6px;
}

.expand-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 0;

  .quota-line {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 12px;

    .quota-label {
      color: var(--color-text-3);
      min-width: 90px;
    }
  }
}

.batch-result {
  .batch-lines {
    margin-top: 6px;
    font-size: 12px;
    color: var(--color-text-3);
  }
}
</style>
