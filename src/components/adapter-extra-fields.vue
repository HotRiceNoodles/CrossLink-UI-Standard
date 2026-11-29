<template>
  <div class="adapter-extra-fields">
    <a-form-item
      v-for="field in visibleFields"
      :key="field.name"
      :field="field.name"
      :label="fieldLabel(field)"
    >
      <a-select
        v-if="field.type === 'select'"
        :model-value="selectValue(field)"
        :placeholder="field.placeholder"
        allow-clear
        @change="
          (v: string | number | boolean | Record<string, unknown> | unknown[]) =>
            setValue(
              field,
              typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
                ? String(v)
                : undefined,
            )
        "
      >
        <a-option
          v-for="opt in field.options ?? []"
          :key="opt.value"
          :value="opt.value"
          :label="opt.label"
        />
      </a-select>

      <a-input-number
        v-else-if="field.type === 'number'"
        :model-value="numberValue(field)"
        :placeholder="field.placeholder"
        hide-button
        @change="(v: number | undefined) => setValue(field, v)"
      />

      <a-switch
        v-else-if="field.type === 'switch'"
        :model-value="switchValue(field)"
        @change="(v: boolean | string | number) => setValue(field, Boolean(v))"
      />

      <a-input-password
        v-else-if="field.type === 'password'"
        :model-value="textValue(field)"
        :placeholder="secretPlaceholder(field)"
        allow-clear
        @input="(v: string) => setValue(field, v)"
      />

      <a-textarea
        v-else-if="field.type === 'textarea'"
        :model-value="textValue(field)"
        :placeholder="field.placeholder"
        :auto-size="{ minRows: 2, maxRows: 6 }"
        @input="(v: string) => setValue(field, v)"
      />

      <a-input
        v-else
        :model-value="textValue(field)"
        :placeholder="field.placeholder"
        allow-clear
        @input="(v: string) => setValue(field, v)"
      />
    </a-form-item>
  </div>
</template>

<script lang="ts">
// evalShowWhen 是纯函数，单独导出便于单测（组件本身走 <script setup>）。
// 后端约定（internal/provider/adapter_registry.go）：show_when 是单个
// "key=value" 条件，对当前 extra_config 草稿求值；条件缺失或无法解析时
// 保守显示（后端反正会无条件校验，UI 不做第二道门）。
export function evalShowWhen(
  showWhen: string | undefined,
  draft: Record<string, unknown>,
): boolean {
  if (!showWhen) return true
  const idx = showWhen.indexOf('=')
  if (idx <= 0) return true
  const key = showWhen.slice(0, idx).trim()
  const value = showWhen.slice(idx + 1).trim()
  return String(draft[key] ?? '') === value
}
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdapterField } from '@/types'

const props = defineProps<{
  fields: AdapterField[]
  modelValue: Record<string, unknown>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: Record<string, unknown>): void
}>()

const { t, te } = useI18n()

// 用户交互过的字段不再自动播种默认值（否则清空选择会被默认值覆盖）。
const touched = ref(new Set<string>())

const visibleFields = computed(() =>
  props.fields.filter((f) => evalShowWhen(f.show_when, props.modelValue)),
)

function fieldLabel(field: AdapterField): string {
  const key = `provider.extraField.${field.name}`
  return te(key) ? t(key) : field.label
}

function isRedacted(value: unknown): boolean {
  return value === '***'
}

function secretPlaceholder(field: AdapterField): string {
  // 后端读取时把敏感字段打码为 "***"，且 PUT 是整体替换 —— 客户端拿不回
  // 原值，只能提示重填；留空则该键不出现在提交的 extra_config 里。
  return isRedacted(props.modelValue[field.name])
    ? t('provider.secretUnchangedPlaceholder')
    : field.placeholder
}

function selectValue(field: AdapterField): string | undefined {
  const v = props.modelValue[field.name]
  return v === undefined || v === null || v === '' ? undefined : String(v)
}

function numberValue(field: AdapterField): number | undefined {
  const v = props.modelValue[field.name]
  if (v === undefined || v === null || v === '') return undefined
  const n = Number(v)
  return Number.isNaN(n) ? undefined : n
}

function switchValue(field: AdapterField): boolean {
  const v = props.modelValue[field.name]
  return v === true || v === 'true'
}

function textValue(field: AdapterField): string {
  const v = props.modelValue[field.name]
  if (v === undefined || v === null || isRedacted(v)) return ''
  return String(v)
}

function setValue(field: AdapterField, v: unknown) {
  touched.value.add(field.name)
  const next = { ...props.modelValue }
  if (v === undefined || v === null || v === '') {
    delete next[field.name]
  } else {
    next[field.name] = v
  }
  emit('update:modelValue', next)
}

// 默认值播种 + 隐藏键剔除：
// - 可见且无值的非 secret 字段播种 default_value（switch→boolean、number→数值）；
// - 因 show_when 失效而隐藏的字段，其键从草稿剔除（选了 2023-06-01 就不发 sampling_policy）；
// - 打码的 "***" 值一律剔除，绝不能原样回传（后端会当真值加密存储）。
function defaultValue(field: AdapterField): unknown {
  const d = field.default_value
  if (d === undefined || d === '') return undefined
  if (field.type === 'switch') return d === 'true'
  if (field.type === 'number') {
    const n = Number(d)
    return Number.isNaN(n) ? d : n
  }
  return d
}

function normalize(): Record<string, unknown> | null {
  const visible = new Set(visibleFields.value.map((f) => f.name))
  const managed = new Map(props.fields.map((f) => [f.name, f]))
  const out: Record<string, unknown> = {}
  let changed = false
  for (const [k, v] of Object.entries(props.modelValue)) {
    const f = managed.get(k)
    if (!f) {
      out[k] = v // 非本组件管理的键（如高级 JSON 合入的 poll_*）原样透传
      continue
    }
    if (!visible.has(k) || isRedacted(v)) {
      changed = true
      continue
    }
    out[k] = v
  }
  for (const f of visibleFields.value) {
    if (f.name in out || f.secret || touched.value.has(f.name)) continue
    const d = defaultValue(f)
    if (d !== undefined) {
      out[f.name] = d
      changed = true
    }
  }
  return changed ? out : null
}

watch(
  () => [props.fields, props.modelValue],
  () => {
    const next = normalize()
    if (next) emit('update:modelValue', next)
  },
  { immediate: true, deep: true },
)
</script>

<style scoped lang="less">
.adapter-extra-fields {
  width: 100%;
}
</style>
