<template>
  <a-card class="general-card plan-config-card">
    <template #title>
      <a-space :size="8">
        <span>{{ t('provider.planSection') }}</span>
        <a-tag v-if="planDraft.plan_mode" color="green" size="small">
          {{ t('provider.planModeOn') }}
        </a-tag>
      </a-space>
    </template>
    <template #extra>
      <a-button type="primary" size="small" :loading="saving" :disabled="!dirty" @click="save">
        {{ t('common.save') }}
      </a-button>
    </template>

    <!-- 纯布局用表单：a-form-item 均无 field，也不调用 validate/resetFields；model 只为满足 Arco 必填 prop -->
    <a-form :model="{}" layout="vertical">
      <a-form-item>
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
            <a-option v-for="p in planPresets" :key="p.id" :value="p.id" :label="presetLabel(p)" />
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
    </a-form>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { providerApi } from '@/api/provider'
import { useLoading } from '@/hooks/loading'
import type { PlanPreset, Provider } from '@/types'

const props = defineProps<{ provider: Provider | null }>()
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const { loading: saving, setLoading } = useLoading()

// ---- 计划池(plan-pool)配置:extra_config 的 plan_* 键由本卡片管理 ----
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

/** 编辑起点快照:判断是否有未保存修改 */
let baseline = ''

function snapshot(): string {
  return JSON.stringify(buildPlanConfig())
}

const dirty = computed(() => snapshot() !== baseline)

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

watch(
  () => props.provider,
  (p) => {
    fillPlanDraft(p?.extra_config)
    baseline = snapshot()
  },
  { immediate: true },
)

async function save() {
  if (!props.provider) return
  setLoading(true)
  try {
    // 整体替换 extra_config:保留非 plan 键(剔除打码 "***" —— 回传会被当真值),
    // plan_* 键按本卡片状态重建;关闭 plan_mode = 全部删除
    const base: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(props.provider.extra_config ?? {})) {
      if ((PLAN_KEYS as readonly string[]).includes(k) || v === '***') continue
      base[k] = v
    }
    const planConfig = buildPlanConfig()
    const extraConfig = { ...base, ...planConfig }

    await providerApi.update(props.provider.id, { extra_config: extraConfig })
    Message.success(t('common.updateSuccess'))
    baseline = snapshot()
    emit('saved')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    setLoading(false)
  }
}

onMounted(loadPlanPresets)
</script>

<style scoped lang="less">
.plan-config-card {
  .plan-mode-label {
    margin-left: 8px;
    font-size: 13px;
  }
}
</style>
