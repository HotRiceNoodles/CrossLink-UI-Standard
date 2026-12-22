<template>
  <a-modal
    :visible="visible"
    :title="t('provider.syncModels')"
    :width="640"
    :mask-closable="false"
    unmount-on-close
    :ok-loading="syncing"
    @cancel="$emit('update:visible', false)"
    @ok="submit"
  >
    <a-space direction="vertical" fill style="width: 100%" :size="12">
      <a-alert type="info">{{ t('provider.syncTip') }}</a-alert>

      <!-- 模型清单:可从上游目录带入,也可手输(* 通配需开 wildcard) -->
      <a-form-item :label="t('provider.syncModelList')">
        <div class="sync-toolbar">
          <a-select
            v-if="remoteModels.length"
            :placeholder="t('provider.syncFromRemote')"
            allow-search
            allow-clear
            style="width: 260px"
            @change="addFromRemote"
          >
            <a-option v-for="m in remoteModels" :key="m.id" :value="m.id" :label="m.id" />
          </a-select>
          <a-button size="small" @click="addRow()">
            {{ t('provider.syncAddRow') }}
          </a-button>
        </div>
        <div class="model-rows">
          <div v-for="(row, i) in rows" :key="i" class="model-row">
            <a-input
              v-model="row.model_name"
              :placeholder="t('provider.syncModelNamePh')"
              class="mono"
            />
            <a-input
              v-model="row.provider_model"
              :placeholder="t('provider.syncProviderModelPh')"
              class="mono"
            />
            <a-input-number
              v-model="row.inputPricePerMillion"
              :min="0"
              :precision="PRICE_PER_MILLION_PRECISION"
              :step="0.001"
              :placeholder="pricePlaceholder"
              hide-button
              style="width: 110px"
            />
            <a-button type="text" status="danger" size="small" @click="rows.splice(i, 1)">
              <template #icon><icon-delete /></template>
            </a-button>
          </div>
        </div>
        <template #extra>
          {{ t('model.inputPriceLabel') }} {{ t('common.pricePerMillionUnit') }} ·
          {{ t('provider.syncRowsHint') }}
        </template>
      </a-form-item>

      <!-- defaults -->
      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="6">
          <a-form-item :label="t('model.weightLabel')">
            <a-input-number v-model="defaults.weight" :min="0" style="width: 100%" />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="6">
          <a-form-item :label="t('model.priorityLabel')">
            <a-input-number v-model="defaults.priority" :min="0" style="width: 100%" />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="12">
          <a-form-item :label="t('provider.updateCatalog')">
            <a-switch v-model="defaults.update_catalog" />
            <template #extra>{{ t('provider.updateCatalogTip') }}</template>
          </a-form-item>
        </a-grid-item>
      </a-grid>
      <a-form-item :label="t('provider.wildcard')">
        <a-switch v-model="defaults.enable_wildcard" />
        <span class="wildcard-hint">{{ t('provider.syncWildcardHint') }}</span>
      </a-form-item>
      <a-form-item v-if="defaults.enable_wildcard" :label="t('provider.wildcardAllowlist')">
        <a-select
          v-model="defaults.wildcard_allowlist"
          :placeholder="t('provider.wildcardAllowlistPh')"
          multiple
          allow-clear
          allow-search
          :allow-create="true"
        />
      </a-form-item>

      <!-- 结果 -->
      <div v-if="result" class="sync-result">
        <a-alert :type="result.errors.length ? 'warning' : 'success'">
          {{ t('provider.syncUpserted', [result.upserted]) }} ·
          {{ t('provider.syncSkipped', [result.skipped]) }}
          <template v-if="result.wildcard_enabled">· {{ t('provider.syncWildcardOn') }}</template>
        </a-alert>
        <div v-if="result.errors.length" class="sync-errors">
          <div v-for="e in result.errors" :key="e.model" class="mono">
            {{ e.model }} — {{ e.error }}
          </div>
        </div>
      </div>
    </a-space>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { providerApi } from '@/api/provider'
import { usePlatformCurrency } from '@/composables/use-platform-currency'
import { getCurrencySymbol } from '@/utils/currency'
import { PRICE_PER_MILLION_PRECISION, toPricePerThousand } from '@/utils/price'
import type { BatchSyncResult, Provider, RemoteModelItem } from '@/types'

const props = defineProps<{
  visible: boolean
  provider: Provider | null
  remoteModels: RemoteModelItem[]
}>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  synced: []
}>()

const { t } = useI18n()

interface SyncRow {
  model_name: string
  provider_model: string
  /** 输入框里的每百万 Token 单价；提交时换算成后端的每千单价 */
  inputPricePerMillion?: number
}

const { platformCurrency } = usePlatformCurrency()
const pricePlaceholder = computed(() => `${getCurrencySymbol(platformCurrency.value)}0.000 / 1M`)

const rows = ref<SyncRow[]>([])
const defaults = reactive({
  weight: 1,
  priority: 1,
  update_catalog: true,
  enable_wildcard: false,
  wildcard_allowlist: [] as string[],
})
const syncing = ref(false)
const result = ref<BatchSyncResult | null>(null)

watch(
  () => props.visible,
  (v) => {
    if (v) {
      rows.value = [{ model_name: '', provider_model: '' }]
      result.value = null
      defaults.weight = 1
      defaults.priority = 1
      defaults.update_catalog = true
      defaults.enable_wildcard = false
      defaults.wildcard_allowlist = []
    }
  },
)

function addRow() {
  rows.value.push({ model_name: '', provider_model: '' })
}

// a-select 的 change 参数是 Arco 声明的宽联合类型（选项值或其数组，清空时为 undefined）；
// 这里只有字符串选项，非字符串一律忽略。
function addFromRemote(
  id:
    | string
    | number
    | boolean
    | Record<string, unknown>
    | (string | number | boolean | Record<string, unknown>)[]
    | undefined,
) {
  if (typeof id !== 'string' || !id) return
  if (!rows.value.some((r) => r.model_name === id)) {
    rows.value.push({ model_name: id, provider_model: id })
  }
}

async function submit() {
  const models = rows.value
    .filter((r) => r.model_name.trim())
    .map((r) => ({
      model_name: r.model_name.trim(),
      provider_model: r.provider_model.trim() || undefined,
      // 留空 = null（不更新价格）
      input_price: toPricePerThousand(r.inputPricePerMillion) ?? null,
    }))
  if (!models.length) {
    Message.warning(t('provider.syncModelNamePh'))
    return
  }
  if (models.length > 500) {
    Message.warning(t('provider.syncTooMany'))
    return
  }
  syncing.value = true
  try {
    const res = await providerApi.batchSyncModels(props.provider!.id, {
      models,
      defaults: {
        weight: defaults.weight,
        priority: defaults.priority,
        update_catalog: defaults.update_catalog,
        enable_wildcard: defaults.enable_wildcard,
        wildcard_allowlist: defaults.enable_wildcard ? defaults.wildcard_allowlist : undefined,
      },
    })
    result.value = res.data
    if (res.data.upserted) emit('synced')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    syncing.value = false
  }
}
</script>

<style scoped lang="less">
.sync-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.model-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 260px;
  overflow: auto;

  .model-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
}

.wildcard-hint {
  margin-inline-start: 8px;
  font-size: 12px;
  color: var(--color-text-3);
}

.sync-result .sync-errors {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-3);
}

.mono {
  font-family: var(--cl-font-mono);
}
</style>
