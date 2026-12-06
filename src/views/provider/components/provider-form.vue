<template>
  <a-drawer
    :visible="visible"
    :width="520"
    :title="isEdit ? t('provider.editProvider') : t('provider.addProvider')"
    :mask-closable="false"
    unmount-on-close
    :ok-loading="submitLoading"
    @cancel="handleClose"
    @ok="handleSubmit"
  >
    <a-form ref="formRef" :model="formData" :rules="formRules" layout="vertical">
      <a-form-item field="name" :label="t('provider.name')">
        <a-input
          v-model="formData.name"
          :placeholder="t('provider.namePlaceholder')"
          :disabled="isEdit"
        />
      </a-form-item>

      <a-form-item field="display_name" :label="t('provider.displayName')">
        <a-input
          v-model="formData.display_name"
          :placeholder="t('provider.displayNamePlaceholder')"
        />
      </a-form-item>

      <a-form-item field="adapter_type" :label="t('provider.adapterType')">
        <a-select
          v-model="formData.adapter_type"
          :placeholder="t('provider.adapterTypePlaceholder')"
          :disabled="isEdit"
        >
          <a-option
            v-for="adapter in adapterList"
            :key="adapter.type"
            :value="adapter.type"
            :label="adapter.display_name"
          />
        </a-select>
      </a-form-item>

      <a-form-item field="base_url" :label="t('provider.baseUrl')">
        <a-input v-model="formData.base_url" :placeholder="t('provider.baseUrlPlaceholder')" />
      </a-form-item>

      <a-form-item field="api_key" :label="t('provider.apiKey')">
        <a-input-password
          v-model="formData.api_key"
          :placeholder="
            isEdit ? t('provider.apiKeyEditPlaceholder') : t('provider.apiKeyCreatePlaceholder')
          "
        />
      </a-form-item>

      <template v-if="extraFields.length > 0">
        <a-divider margin="8" orientation="left">
          {{ t('provider.adapterSettings') }}
        </a-divider>
        <AdapterExtraFields v-model="extraDraft" :fields="extraFields" />
      </template>

      <!-- 计划池(plan-pool):一个供应商挂多账号按套餐路由;键由本表单管理 -->
      <a-collapse :bordered="false" class="advanced-collapse">
        <a-collapse-item key="plan" :header="t('provider.planSection')">
          <a-form-item field="plan_mode">
            <a-switch v-model="planDraft.plan_mode" />
            <span class="plan-mode-label">{{ t('provider.planMode') }}</span>
            <template #extra>{{ t('provider.planModeTip') }}</template>
          </a-form-item>

          <template v-if="planDraft.plan_mode">
            <a-form-item :label="t('provider.planPreset')">
              <a-select
                v-model="planDraft.plan_preset"
                :placeholder="t('provider.planPresetPh')"
                allow-clear
                allow-search
                :loading="presetsLoading"
              >
                <a-option
                  v-for="p in planPresets"
                  :key="p.id"
                  :value="p.id"
                  :label="presetLabel(p)"
                />
              </a-select>
              <template #extra>{{ t('provider.planPresetTip') }}</template>
            </a-form-item>

            <a-grid :cols="24" :col-gap="12">
              <a-grid-item :span="12">
                <a-form-item :label="t('provider.affinityTtl')">
                  <a-input-number
                    v-model="planDraft.affinity_ttl_seconds"
                    :min="60"
                    :max="86400"
                    :step="60"
                    style="width: 100%"
                  />
                  <template #extra>{{ t('provider.affinityTtlTip') }}</template>
                </a-form-item>
              </a-grid-item>
              <a-grid-item :span="12">
                <a-form-item :label="t('provider.poolMaxSwitches')">
                  <a-input-number
                    v-model="planDraft.pool_max_switches"
                    :min="1"
                    :max="32"
                    style="width: 100%"
                  />
                  <template #extra>{{ t('provider.poolMaxSwitchesTip') }}</template>
                </a-form-item>
              </a-grid-item>
            </a-grid>

            <a-form-item :label="t('provider.wildcard')">
              <a-switch v-model="planDraft.wildcard_enabled" />
              <span class="plan-mode-label">{{ t('provider.wildcardEnabled') }}</span>
              <template #extra>{{ t('provider.wildcardTip') }}</template>
            </a-form-item>
            <a-form-item v-if="planDraft.wildcard_enabled" :label="t('provider.wildcardAllowlist')">
              <a-select
                v-model="planDraft.wildcard_allowlist"
                :placeholder="t('provider.wildcardAllowlistPh')"
                multiple
                allow-clear
                allow-search
                :allow-create="true"
              />
            </a-form-item>
            <a-form-item :label="t('provider.catalogModels')">
              <a-select
                v-model="planDraft.catalog_models"
                :placeholder="t('provider.catalogModelsPh')"
                multiple
                allow-clear
                allow-search
                :allow-create="true"
              />
              <template #extra>{{ t('provider.catalogModelsTip') }}</template>
            </a-form-item>
          </template>
        </a-collapse-item>
      </a-collapse>

      <a-collapse :bordered="false" class="advanced-collapse">
        <a-collapse-item key="json" :header="t('provider.advancedJson')">
          <a-textarea
            v-model="extraConfigStr"
            :placeholder="t('provider.extraConfigPlaceholder')"
            :auto-size="{ minRows: 3, maxRows: 8 }"
          />
          <div class="advanced-hint">{{ t('provider.advancedJsonHint') }}</div>
        </a-collapse-item>
      </a-collapse>
    </a-form>
  </a-drawer>
</template>

<script setup lang="ts">
import { computed, ref, reactive, watch } from 'vue'
import { Message } from '@arco-design/web-vue'
import { useI18n } from 'vue-i18n'
import { providerApi } from '@/api/provider'
import { useLoading } from '@/hooks/loading'
import AdapterExtraFields from '@/components/adapter-extra-fields.vue'
import type { Provider, Adapter, ProviderCreateRequest, PlanPreset } from '@/types'

const { t } = useI18n()

interface Props {
  visible: boolean
  isEdit: boolean
  provider?: Provider
  adapterList: Adapter[]
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'success'): void
}>()

const formRef = ref()
const { loading: submitLoading, setLoading: setSubmitLoading } = useLoading()
const extraConfigStr = ref('')
// 动态字段草稿（extra_config 的表单化部分）；组件挂载/字段变化时会自动播种默认值
const extraDraft = ref<Record<string, unknown>>({})

// ---- 计划池(plan-pool)配置:extra_config 的 plan_* 键由本表单管理 ----
const PLAN_KEYS = [
  'plan_mode',
  'plan_preset',
  'affinity_ttl_seconds',
  'pool_max_switches',
  'wildcard_enabled',
  'wildcard_allowlist',
  'catalog_models',
  'custom_quota_patterns',
] as const

interface PlanDraft {
  plan_mode: boolean
  plan_preset?: string
  affinity_ttl_seconds?: number
  pool_max_switches?: number
  wildcard_enabled: boolean
  wildcard_allowlist: string[]
  catalog_models: string[]
  /** custom_quota_patterns 等高级键不在表单内,编辑时原样保留 */
  passthrough: Record<string, unknown>
}

const planDraft = reactive<PlanDraft>({
  plan_mode: false,
  wildcard_enabled: false,
  wildcard_allowlist: [],
  catalog_models: [],
  passthrough: {},
})

const planPresets = ref<PlanPreset[]>([])
const presetsLoading = ref(false)

async function loadPlanPresets() {
  if (planPresets.value.length) return
  presetsLoading.value = true
  try {
    const res = await providerApi.planPresets()
    planPresets.value = res.data ?? []
  } catch {
    planPresets.value = []
  } finally {
    presetsLoading.value = false
  }
}

function presetLabel(p: PlanPreset): string {
  const parts = [p.name]
  if (p.vendor) parts.push(p.vendor)
  if (p.region) parts.push(p.region === 'cn' ? 'CN' : 'Intl')
  return parts.join(' · ')
}

function resetPlanDraft() {
  planDraft.plan_mode = false
  planDraft.plan_preset = undefined
  planDraft.affinity_ttl_seconds = undefined
  planDraft.pool_max_switches = undefined
  planDraft.wildcard_enabled = false
  planDraft.wildcard_allowlist = []
  planDraft.catalog_models = []
  planDraft.passthrough = {}
}

function fillPlanDraft(config?: Record<string, unknown>) {
  resetPlanDraft()
  if (!config) return
  planDraft.plan_mode = config.plan_mode === true
  if (typeof config.plan_preset === 'string' && config.plan_preset)
    planDraft.plan_preset = config.plan_preset
  if (typeof config.affinity_ttl_seconds === 'number')
    planDraft.affinity_ttl_seconds = config.affinity_ttl_seconds
  if (typeof config.pool_max_switches === 'number')
    planDraft.pool_max_switches = config.pool_max_switches
  planDraft.wildcard_enabled = config.wildcard_enabled === true
  if (Array.isArray(config.wildcard_allowlist))
    planDraft.wildcard_allowlist = config.wildcard_allowlist.filter(
      (v): v is string => typeof v === 'string',
    )
  if (Array.isArray(config.catalog_models))
    planDraft.catalog_models = config.catalog_models.filter(
      (v): v is string => typeof v === 'string',
    )
  // 表单未管理的 plan 键(custom_quota_patterns)原样透传
  if (config.custom_quota_patterns !== undefined) {
    planDraft.passthrough.custom_quota_patterns = config.custom_quota_patterns
  }
}

/** 计划池表单 → extra_config 的 plan_* 键;关闭时返回空(调用方负责剥键) */
function buildPlanConfig(): Record<string, unknown> {
  if (!planDraft.plan_mode) return {}
  const out: Record<string, unknown> = {
    plan_mode: true,
    ...planDraft.passthrough,
  }
  if (planDraft.plan_preset) out.plan_preset = planDraft.plan_preset
  if (typeof planDraft.affinity_ttl_seconds === 'number')
    out.affinity_ttl_seconds = planDraft.affinity_ttl_seconds
  if (typeof planDraft.pool_max_switches === 'number')
    out.pool_max_switches = planDraft.pool_max_switches
  if (planDraft.wildcard_enabled) {
    out.wildcard_enabled = true
    if (planDraft.wildcard_allowlist.length) out.wildcard_allowlist = planDraft.wildcard_allowlist
  }
  if (planDraft.catalog_models.length) out.catalog_models = planDraft.catalog_models
  return out
}

const formData = reactive<ProviderCreateRequest & { api_key?: string }>({
  name: '',
  display_name: '',
  adapter_type: '',
  base_url: '',
  api_key: '',
  extra_config: undefined,
})

const formRules = {
  name: [{ required: true, message: t('provider.nameRequired') }],
  display_name: [{ required: true, message: t('provider.displayNameRequired') }],
  adapter_type: [{ required: true, message: t('provider.adapterTypeRequired') }],
}

// 当前适配器的表单元数据（来自 GET /adapters 的 meta.extra_fields）
const extraFields = computed(
  () => props.adapterList.find((a) => a.type === formData.adapter_type)?.extra_fields ?? [],
)

// 编辑态预填高级 JSON：只保留动态表单与计划池表单未管理的键（poll_* 等调优项），
// 且剔除打码的 "***" —— 后端 PUT 整体替换 extra_config，把 "***" 原样
// 回传会被当真值加密存储。
function seedAdvancedJson(config?: Record<string, unknown>) {
  if (!config) {
    extraConfigStr.value = ''
    return
  }
  const managed = new Set(extraFields.value.map((f) => f.name))
  const planManaged = new Set<string>(PLAN_KEYS)
  const rest: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(config)) {
    if (managed.has(k) || planManaged.has(k) || v === '***') continue
    rest[k] = v
  }
  extraConfigStr.value = Object.keys(rest).length ? JSON.stringify(rest, null, 2) : ''
}

function resetForm() {
  formData.name = ''
  formData.display_name = ''
  formData.adapter_type = ''
  formData.base_url = ''
  formData.api_key = ''
  formData.extra_config = undefined
  extraConfigStr.value = ''
  extraDraft.value = {}
  resetPlanDraft()
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    if (props.isEdit && props.provider) {
      formData.name = props.provider.name
      formData.display_name = props.provider.display_name
      formData.adapter_type = props.provider.adapter_type
      formData.base_url = props.provider.base_url || ''
      formData.api_key = ''
      formData.extra_config = props.provider.extra_config
      // 动态字段草稿交给组件回显/剔除打码值；原始 JSON 区只放非托管键
      extraDraft.value = { ...(props.provider.extra_config ?? {}) }
      fillPlanDraft(props.provider.extra_config)
      seedAdvancedJson(props.provider.extra_config)
      loadPlanPresets()
    } else {
      resetForm()
    }
  },
)

// 创建态切换适配器时重置草稿，让新适配器的默认值重新播种
watch(
  () => formData.adapter_type,
  () => {
    if (props.isEdit) return
    extraDraft.value = {}
  },
)

function handleClose() {
  emit('update:visible', false)
}

async function handleSubmit() {
  const errors = await formRef.value?.validate()
  if (errors) return

  // 合并顺序：高级 JSON 打底，动态表单字段覆盖同名键
  let extraConfig: Record<string, unknown> | undefined
  if (extraConfigStr.value.trim()) {
    try {
      extraConfig = JSON.parse(extraConfigStr.value)
    } catch {
      Message.error(t('provider.extraConfigInvalidJson'))
      return
    }
  }
  if (Object.keys(extraDraft.value).length) {
    extraConfig = { ...(extraConfig ?? {}), ...extraDraft.value }
  }
  // 计划池键由本表单管理:先剥离(含高级 JSON 里手写的),再按表单状态重建;
  // plan_mode 关闭 = 全部删除
  if (extraConfig) {
    for (const k of PLAN_KEYS) delete extraConfig[k]
  }
  const planConfig = buildPlanConfig()
  if (Object.keys(planConfig).length) {
    extraConfig = { ...(extraConfig ?? {}), ...planConfig }
  }
  if (extraConfig && Object.keys(extraConfig).length === 0) {
    extraConfig = undefined
  }

  setSubmitLoading(true)
  try {
    const payload: Partial<ProviderCreateRequest> & { api_key?: string } = {
      name: formData.name,
      display_name: formData.display_name,
      adapter_type: formData.adapter_type,
      base_url: formData.base_url || undefined,
      api_key: formData.api_key || undefined,
      extra_config: extraConfig,
    }

    if (props.isEdit && props.provider) {
      await providerApi.update(props.provider.id, payload)
      Message.success(t('common.updateSuccess'))
    } else {
      await providerApi.create(payload as ProviderCreateRequest)
      Message.success(t('common.createSuccess'))
    }

    emit('update:visible', false)
    emit('success')
  } catch {
    Message.error(t('common.operationFail'))
  } finally {
    setSubmitLoading(false)
  }
}
</script>

<style scoped lang="less">
.plan-mode-label {
  margin-inline-start: 8px;
  font-size: 13px;
}

.advanced-collapse {
  margin-top: 4px;
  background: transparent;
}
.advanced-hint {
  margin-top: 8px;
  color: var(--color-text-3);
  font-size: 12px;
}
</style>
