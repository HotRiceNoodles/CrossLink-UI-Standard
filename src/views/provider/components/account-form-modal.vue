<template>
  <a-modal
    :visible="visible"
    :title="editing ? t('provider.editAccount') : t('provider.addAccount')"
    :width="640"
    :mask-closable="false"
    unmount-on-close
    :ok-loading="savingLocal"
    :ok-text="t('common.save')"
    @cancel="$emit('update:visible', false)"
    @ok="save"
  >
    <a-form :model="form" layout="vertical">
      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="12">
          <a-form-item :label="t('provider.accountName')" required>
            <a-input v-model="form.name" :max-length="64" />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="12">
          <a-form-item :label="t('provider.apiKey')">
            <a-input-password
              v-model="form.api_key"
              :placeholder="
                editing
                  ? t('provider.apiKeyEditPlaceholder')
                  : t('provider.apiKeyCreatePlaceholder')
              "
            />
            <template v-if="editing" #extra>{{ t('provider.apiKeyKeepHint') }}</template>
          </a-form-item>
        </a-grid-item>
      </a-grid>

      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.planTier')">
            <a-select
              v-model="form.plan_tier"
              :placeholder="t('provider.planTierPh')"
              allow-clear
              allow-search
              :allow-create="true"
              @change="seedQuotaFromTier"
            >
              <a-option-group v-for="p in presetsWithTiers" :key="p.id" :title="p.name">
                <a-option
                  v-for="tier in p.tiers ?? []"
                  :key="tier.id"
                  :value="tier.id"
                  :label="tierLabel(p, tier)"
                />
              </a-option-group>
            </a-select>
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('model.weightLabel')">
            <a-input-number v-model="form.weight" :min="0" :max="1000" style="width: 100%" />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('model.priorityLabel')">
            <a-input-number v-model="form.priority" :min="0" :max="1000" style="width: 100%" />
          </a-form-item>
        </a-grid-item>
      </a-grid>

      <!-- 配额配置:结构化编辑;全空 = 不跟踪 -->
      <a-divider margin="8" orientation="left">{{ t('provider.quotaConfig') }}</a-divider>
      <div class="quota-hint">{{ t('provider.quotaHint') }}</div>
      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limit5hReq')">
            <a-input-number
              v-model="quota.limit_5h_requests"
              :min="0"
              :step="100"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limitWeekReq')">
            <a-input-number
              v-model="quota.limit_weekly_requests"
              :min="0"
              :step="1000"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limitMonthReq')">
            <a-input-number
              v-model="quota.limit_monthly_requests"
              :min="0"
              :step="10000"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limit5hTok')">
            <a-input-number
              v-model="quota.limit_5h_tokens"
              :min="0"
              :step="100000"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limitWeekTok')">
            <a-input-number
              v-model="quota.limit_weekly_tokens"
              :min="0"
              :step="1000000"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.limitMonthTok')">
            <a-input-number
              v-model="quota.limit_monthly_tokens"
              :min="0"
              :step="10000000"
              hide-button
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
      </a-grid>
      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.softThreshold')">
            <a-input-number
              v-model="quota.soft_threshold"
              :min="0.5"
              :max="0.99"
              :step="0.05"
              :precision="2"
              style="width: 100%"
            />
            <template #extra>0.5-0.99;{{ t('provider.defaultIs', ['0.90']) }}</template>
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.weeklyMode')">
            <a-select v-model="quota.weekly_mode" allow-clear>
              <a-option value="rolling_7d" label="rolling_7d" />
              <a-option value="calendar_week" label="calendar_week" />
            </a-select>
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.monthlyFee')">
            <a-input-number
              v-model="quota.monthly_fee"
              :min="0"
              :precision="2"
              :step="1"
              style="width: 100%"
            />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.cooldown5h')">
            <a-input-number
              v-model="quota.cooldown_5h_minutes"
              :min="0"
              :max="1440"
              :step="5"
              hide-button
              style="width: 100%"
            />
            <template #extra>{{ t('provider.minutesUnit') }};0=30</template>
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.cooldownWeek')">
            <a-input-number
              v-model="quota.cooldown_weekly_hours"
              :min="0"
              :max="192"
              :step="1"
              hide-button
              style="width: 100%"
            />
            <template #extra>{{ t('provider.hoursUnit') }};0=12</template>
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="8">
          <a-form-item :label="t('provider.cooldownMonth')">
            <a-input-number
              v-model="quota.cooldown_monthly_hours"
              :min="0"
              :max="768"
              :step="1"
              hide-button
              style="width: 100%"
            />
            <template #extra>{{ t('provider.hoursUnit') }};0=24</template>
          </a-form-item>
        </a-grid-item>
      </a-grid>

      <!-- 上游请求头覆盖(凭据/逐跳头禁止) -->
      <a-divider margin="8" orientation="left">{{ t('provider.extraHeaders') }}</a-divider>
      <div class="quota-hint">{{ t('provider.extraHeadersHint') }}</div>
      <div class="kv-editor">
        <div v-for="(row, i) in headerRows" :key="i" class="kv-row">
          <a-input v-model="row.key" placeholder="Header-Name" />
          <a-input v-model="row.value" placeholder="value" />
          <a-button type="text" status="danger" size="small" @click="headerRows.splice(i, 1)">
            <template #icon><icon-delete /></template>
          </a-button>
        </div>
        <a-button size="small" @click="headerRows.push({ key: '', value: '' })">
          {{ t('common.add') }}
        </a-button>
      </div>
    </a-form>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { providerApi } from '@/api/provider'
import type {
  AccountInput,
  AccountQuotaConfig,
  PlanPreset,
  PlanPresetTier,
  Provider,
  ProviderAccount,
} from '@/types'

const props = defineProps<{
  visible: boolean
  provider: Provider | null
  editing: ProviderAccount | null
  presets: PlanPreset[]
}>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: []
}>()

const { t } = useI18n()

const form = reactive<AccountInput>({
  name: '',
  api_key: '',
  weight: 100,
  priority: 1,
  plan_tier: '',
})
const quota = reactive<AccountQuotaConfig>({})
const headerRows = ref<{ key: string; value: string }[]>([])
const savingLocal = ref(false)

const presetsWithTiers = computed(() => props.presets.filter((p) => (p.tiers ?? []).length > 0))

function tierLabel(p: PlanPreset, tier: PlanPresetTier): string {
  const fee = tier.quota.monthly_fee
  return fee ? `${tier.name} · ${fee}` : tier.name
}

// 选档位 → 用该档的配额模板播种(可再手改)
// 参数类型对齐 a-select 的 change 事件(Arco 声明的宽联合类型,清空时为 undefined);非字符串一律忽略
function seedQuotaFromTier(
  tierId:
    | string
    | number
    | boolean
    | Record<string, unknown>
    | (string | number | boolean | Record<string, unknown>)[]
    | undefined,
) {
  if (typeof tierId !== 'string' || !tierId) return
  for (const p of props.presets) {
    const tier = (p.tiers ?? []).find((x) => x.id === tierId)
    if (tier) {
      Object.keys(quota).forEach((k) => delete (quota as Record<string, unknown>)[k])
      Object.assign(quota, tier.quota)
      return
    }
  }
}

watch(
  () => props.visible,
  (v) => {
    if (!v) return
    const e = props.editing
    form.name = e?.name ?? ''
    form.api_key = ''
    form.weight = e?.weight ?? 100
    form.priority = e?.priority ?? 1
    form.plan_tier = e?.plan_tier ?? ''
    Object.keys(quota).forEach((k) => delete (quota as Record<string, unknown>)[k])
    if (e?.quota_config) Object.assign(quota, e.quota_config)
    headerRows.value = Object.entries(e?.extra_headers ?? {}).map(([key, value]) => ({
      key,
      value,
    }))
  },
)

function cleanQuota(): AccountQuotaConfig | undefined {
  const out: Record<string, number | string> = {}
  for (const [k, v] of Object.entries(quota)) {
    if (v === undefined || v === null || v === '') continue
    out[k] = v as number | string
  }
  return Object.keys(out).length ? (out as AccountQuotaConfig) : undefined
}

function cleanHeaders(): Record<string, string> | undefined {
  const out: Record<string, string> = {}
  for (const row of headerRows.value) {
    const k = row.key.trim()
    if (k) out[k] = row.value
  }
  return Object.keys(out).length ? out : undefined
}

async function save() {
  if (!props.provider) return
  if (!form.name.trim()) {
    Message.warning(t('provider.accountName'))
    return
  }
  if (!props.editing && !form.api_key?.trim()) {
    Message.warning(t('provider.apiKeyCreatePlaceholder'))
    return
  }
  savingLocal.value = true
  try {
    const payload: AccountInput = {
      name: form.name.trim(),
      weight: form.weight,
      priority: form.priority,
      plan_tier: (form.plan_tier as string) || '',
      quota_config: cleanQuota() ?? {},
      extra_headers: cleanHeaders() ?? {},
    }
    if (form.api_key?.trim()) payload.api_key = form.api_key.trim()
    if (props.editing) {
      await providerApi.updateAccount(props.provider.id, props.editing.id, payload)
    } else {
      await providerApi.createAccount(props.provider.id, payload)
    }
    Message.success(t('common.updateSuccess'))
    emit('saved')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string; error_code?: string } } }
    const code = e.response?.data?.error_code
    if (code === 'account_name_exists') Message.error(t('provider.errNameExists'))
    else if (code === 'account_key_duplicate') Message.error(t('provider.errKeyDuplicate'))
    else if (code === 'quota_config_invalid') Message.error(t('provider.errQuotaInvalid'))
    else if (code === 'upstream_header_forbidden' || code === 'upstream_header_invalid')
      Message.error(e.response?.data?.error || t('provider.errHeader'))
    else Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    savingLocal.value = false
  }
}
</script>

<style scoped lang="less">
.quota-hint {
  margin-bottom: 10px;
  color: var(--color-text-3);
  font-size: 12px;
}

.kv-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .kv-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
