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
import { PREFERRED_ADAPTERS } from '@/utils/adapter-order'
import AdapterExtraFields from '@/components/adapter-extra-fields.vue'
import type { Provider, Adapter, ProviderCreateRequest } from '@/types'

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

// 编辑态预填高级 JSON：只保留动态表单未管理的键（poll_* 等调优项），
// 且剔除打码的 "***" —— 后端 PUT 整体替换 extra_config，把 "***" 原样
// 回传会被当真值加密存储。
function seedAdvancedJson(config?: Record<string, unknown>) {
  if (!config) {
    extraConfigStr.value = ''
    return
  }
  const managed = new Set(extraFields.value.map((f) => f.name))
  const rest: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(config)) {
    if (managed.has(k) || v === '***') continue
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
      seedAdvancedJson(props.provider.extra_config)
    } else {
      resetForm()
    }
  },
)

// 新建时默认选中 OpenAI Compatible（用得最多）。列表里没有它时保持不选。
// 适配器列表可能比抽屉打开得晚，所以这里同时盯着两者；只在「新建 + 还没选」时补，
// 用户改选之后刷新列表不会被改回去。
watch(
  () => [props.visible, props.isEdit, props.adapterList] as const,
  () => {
    if (!props.visible || props.isEdit || formData.adapter_type) return
    formData.adapter_type =
      props.adapterList.find((a) => a.type === PREFERRED_ADAPTERS[0])?.type ?? ''
  },
  { immediate: true },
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
