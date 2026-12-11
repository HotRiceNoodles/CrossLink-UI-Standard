<template>
  <a-drawer
    :visible="visible"
    :width="560"
    :title="t('planPool.createTitle')"
    :mask-closable="false"
    unmount-on-close
    :ok-loading="creating"
    @cancel="$emit('update:visible', false)"
    @ok="submit"
  >
    <a-alert type="info" style="margin-bottom: 16px">
      {{ t('planPool.createTip') }}
    </a-alert>

    <a-form :model="form" layout="vertical">
      <a-divider margin="8" orientation="left">{{ t('planPool.accessSection') }}</a-divider>

      <a-form-item :label="t('provider.planPreset')" required>
        <a-select
          v-model="form.presetId"
          :placeholder="t('provider.planPresetPh')"
          allow-search
          :loading="presetsLoading"
          @change="onPresetChange"
        >
          <a-option v-for="p in presets" :key="p.id" :value="p.id" :label="presetLabel(p)" />
        </a-select>
        <template #extra>{{ t('planPool.presetAutoFill') }}</template>
      </a-form-item>

      <a-grid :cols="24" :col-gap="12">
        <a-grid-item :span="12">
          <a-form-item :label="t('provider.name')" required>
            <a-input v-model="form.name" :placeholder="t('provider.namePlaceholder')" />
          </a-form-item>
        </a-grid-item>
        <a-grid-item :span="12">
          <a-form-item :label="t('provider.displayName')" required>
            <a-input
              v-model="form.display_name"
              :placeholder="t('provider.displayNamePlaceholder')"
            />
          </a-form-item>
        </a-grid-item>
      </a-grid>

      <a-form-item :label="t('provider.adapterType')" required>
        <a-select v-model="form.adapter_type" :placeholder="t('provider.adapterTypePlaceholder')">
          <a-option
            v-for="a in adapterOptions"
            :key="a.type"
            :value="a.type"
            :label="adapterLabel(a.type)"
          />
        </a-select>
        <template #extra>{{ t('planPool.adapterConstraint') }}</template>
      </a-form-item>

      <a-form-item :label="t('provider.baseUrl')" required>
        <a-input v-model="form.base_url" :placeholder="t('provider.baseUrlPlaceholder')" />
      </a-form-item>

      <a-divider margin="8" orientation="left">{{ t('planPool.keysSection') }}</a-divider>

      <a-form-item :label="t('provider.planTier')">
        <a-select
          v-model="form.plan_tier"
          :placeholder="t('provider.planTierPh')"
          allow-clear
          allow-search
          :allow-create="true"
          @change="onTierChange"
        >
          <a-option
            v-for="tier in currentTiers"
            :key="tier.id"
            :value="tier.id"
            :label="tierLabel(tier)"
          />
        </a-select>
        <template #extra>{{ t('planPool.tierSeedsQuota') }}</template>
      </a-form-item>

      <a-form-item :label="t('provider.batchImport')" required>
        <a-textarea
          v-model="form.lines"
          :auto-size="{ minRows: 6, maxRows: 14 }"
          :placeholder="t('provider.batchLinesPh')"
          class="mono"
        />
        <template #extra>{{ t('provider.batchLinesTip') }}</template>
      </a-form-item>
    </a-form>
  </a-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { providerApi } from '@/api/provider'
import { useLoading } from '@/hooks/loading'
import type { Adapter, PlanPreset, PlanPresetTier, Provider } from '@/types'

const props = defineProps<{ visible: boolean; adapterList: Adapter[] }>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  created: [provider: Provider]
}>()

const { t } = useI18n()
const { loading: creating, setLoading } = useLoading()

const presets = ref<PlanPreset[]>([])
const presetsLoading = ref(false)

const form = reactive({
  presetId: '' as string,
  name: '',
  display_name: '',
  adapter_type: '',
  base_url: '',
  plan_tier: '' as string,
  lines: '',
})

const currentPreset = computed(() => presets.value.find((p) => p.id === form.presetId))
const currentTiers = computed(() => currentPreset.value?.tiers ?? [])

// 适配器候选:预设推荐的在前;没有预设时回落到全局适配器表
// 套餐池只支持两种协议族适配器(与后端预设一致):anthropic / openai_compatible
const PLAN_POOL_ADAPTERS = ['anthropic', 'openai_compatible'] as const

const adapterOptions = computed(() => {
  const recs = (currentPreset.value?.adapters ?? [])
    .map((a) => ({ type: a.type }))
    .filter((a) => (PLAN_POOL_ADAPTERS as readonly string[]).includes(a.type))
  const rest = (PLAN_POOL_ADAPTERS as readonly string[])
    .filter((t) => !recs.some((r) => r.type === t))
    .map((t) => ({ type: t }))
  return [...recs, ...rest]
})

function presetLabel(p: PlanPreset): string {
  const parts = [p.name]
  if (p.vendor) parts.push(p.vendor)
  if (p.region) parts.push(p.region === 'cn' ? 'CN' : 'Intl')
  return parts.join(' · ')
}

function tierLabel(tier: PlanPresetTier): string {
  return tier.quota.monthly_fee ? `${tier.name} · ${tier.quota.monthly_fee}` : tier.name
}

function adapterLabel(type: string): string {
  return props.adapterList.find((a) => a.type === type)?.display_name ?? type
}

/** 选预设 → 自动带入推荐适配器与接入地址(可再手改) */
function onPresetChange() {
  const p = currentPreset.value
  if (!p) return
  const rec =
    p.adapters.find(
      (a) => a.recommended && (PLAN_POOL_ADAPTERS as readonly string[]).includes(a.type),
    ) ?? p.adapters.find((a) => (PLAN_POOL_ADAPTERS as readonly string[]).includes(a.type))
  if (rec) {
    form.adapter_type = rec.type
    if (rec.base_url) form.base_url = rec.base_url
  }
}

// 更换适配器族 → base_url 同步为该预设在此协议族下的端点
// (每个预设在 anthropic / openai_compatible 下各有一个不同地址;无对应项则保持不变)
watch(
  () => form.adapter_type,
  (type) => {
    if (!type) return
    const entry = currentPreset.value?.adapters.find((a) => a.type === type)
    if (entry?.base_url) form.base_url = entry.base_url
  },
)

/** 选档位 → 默认命名前缀跟随档位;配额在批量导入时由 tier 模板播种 */
function onTierChange() {
  // tier 选择仅作为批量导入的 plan_tier 与配额模板来源
}

async function loadPresets() {
  if (presets.value.length) return
  presetsLoading.value = true
  try {
    const res = await providerApi.planPresets()
    presets.value = res.data ?? []
  } catch {
    presets.value = []
  } finally {
    presetsLoading.value = false
  }
}

watch(
  () => props.visible,
  (v) => {
    if (!v) return
    Object.assign(form, {
      presetId: '',
      name: '',
      display_name: '',
      adapter_type: '',
      base_url: '',
      plan_tier: '',
      lines: '',
    })
    loadPresets()
  },
)

/** 该档位的配额模板(选了预设档位时播种给每个账号) */
function tierQuota(): Record<string, unknown> | undefined {
  const tier = currentTiers.value.find((x) => x.id === form.plan_tier)
  const tpl = tier?.quota ?? currentPreset.value?.quota_template
  return tpl && Object.keys(tpl).length ? (tpl as Record<string, unknown>) : undefined
}

async function submit() {
  if (
    !form.name.trim() ||
    !form.display_name.trim() ||
    !form.adapter_type ||
    !form.base_url.trim()
  ) {
    Message.warning(t('planPool.accessRequired'))
    return
  }
  const lines = form.lines
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
  if (!lines.length) {
    Message.warning(t('provider.batchLinesPh'))
    return
  }

  setLoading(true)
  try {
    // 1. 创建供应商行:plan_mode 随预设开启;凭据由账号池承载,行本身不放 key
    const extraConfig: Record<string, unknown> = { plan_mode: true }
    if (form.presetId) extraConfig.plan_preset = form.presetId
    const created = await providerApi.create({
      name: form.name.trim(),
      display_name: form.display_name.trim(),
      adapter_type: form.adapter_type,
      base_url: form.base_url.trim(),
      extra_config: extraConfig,
    })

    // 2. 批量创建账号(逐行 name,key;配额取档位模板)
    const batch = await providerApi.batchCreateAccounts(created.data.id, {
      lines: lines.join('\n'),
      plan_tier: form.plan_tier || undefined,
      quota_config: tierQuota() as never,
    })
    if (batch.data.errors?.length) {
      Message.warning(t('planPool.createdWithErrors', [created.data.id, batch.data.errors.length]))
    } else {
      Message.success(t('planPool.createdOk', [batch.data.created]))
    }
    emit('update:visible', false)
    emit('created', created.data)
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    setLoading(false)
  }
}
</script>

<style scoped lang="less">
.mono {
  font-family: var(--cl-font-mono);
}
</style>
