<template>
  <div class="step-basics">
    <a-alert type="warning" class="immutable-alert">{{ t('firstRun.immutableWarning') }}</a-alert>

    <!-- 纯布局用表单：无 field、不走 validate/resetFields，model 只为满足 Arco 的必填类型 -->
    <a-form :model="{}" layout="vertical">
      <a-form-item :label="t('setup.timezoneLabel')">
        <TimezoneSelect
          v-if="timezoneEditable"
          v-model="timezone"
          :placeholder="t('setup.timezonePlaceholder')"
        />
        <div v-else class="locked-value">
          <a-input :model-value="basics.timezoneName" readonly />
          <a-tag color="gray">{{ t('firstRun.locked') }}</a-tag>
        </div>
        <template #extra>
          <span class="field-hint">{{ t('setup.timezoneHint') }}</span>
        </template>
      </a-form-item>

      <a-form-item
        :label="t('firstRun.currencyLabel')"
        :validate-status="currencyError ? 'error' : undefined"
        :help="currencyError || undefined"
      >
        <CurrencySelect
          v-if="currencyEditable"
          v-model="currency"
          :placeholder="t('firstRun.currencyRequired')"
        />
        <div v-else class="locked-value">
          <a-input :model-value="lockedCurrencyLabel" readonly />
          <a-tag color="gray">{{ t('firstRun.locked') }}</a-tag>
        </div>
        <template #extra>
          <span class="field-hint">{{ t('firstRun.currencyHint') }}</span>
        </template>
      </a-form-item>
    </a-form>

    <a-alert v-if="submitError" type="error">{{ submitError }}</a-alert>
    <!-- 状态读取失败：两项都只读且不能保存，要说清楚原因而不是让按钮莫名变灰 -->
    <a-alert v-else-if="stateUnknown" type="error">{{ t('firstRun.loadFailed') }}</a-alert>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import TimezoneSelect from '@/components/timezone-select.vue'
import CurrencySelect from '@/components/currency-select.vue'
import { useFirstRunSetup } from '@/composables/use-first-run-setup'
import { getCurrencySymbol, isCurrencyCode } from '@/utils/currency'
import { detectTimezone } from '@/utils/timezone'

/**
 * 首装向导第一步：保存后不可修改的两项设定。
 *
 * 统计时区默认选中浏览器所在时区；结算币种**不预填**——之前「快速配置」不经过
 * 币种、默认提交 CNY，部署的币种被静默锁死。已配置过的项只读展示。
 * 保存逻辑在 useFirstRunSetup（只提交还没配置的项，两项互不影响）。
 */
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const { basics, saveBasics } = useFirstRunSetup()

const timezone = ref(detectTimezone())
const currency = ref('')
const saving = ref(false)
const submitError = ref('')

const timezoneEditable = computed(() => basics.value.timezone === 'unset')
const currencyEditable = computed(() => basics.value.currency === 'unset')

const stateUnknown = computed(
  () => basics.value.timezone === 'unknown' || basics.value.currency === 'unknown',
)

const lockedCurrencyLabel = computed(() => {
  const code = basics.value.currencyCode
  return code ? `${code} ${getCurrencySymbol(code)}` : ''
})

const currencyError = computed(() =>
  currency.value && !isCurrencyCode(currency.value) ? t('firstRun.currencyInvalid') : '',
)

// 状态未知（没加载到）时不能保存：否则会把没配的项当成已配直接放行
const canSave = computed(
  () =>
    !saving.value &&
    basics.value.currency !== 'unknown' &&
    basics.value.timezone !== 'unknown' &&
    (currencyEditable.value ? isCurrencyCode(currency.value) : true) &&
    (timezoneEditable.value ? !!timezone.value : true),
)

/** @returns 是否保存成功（成功后父组件进入下一步） */
async function save(): Promise<boolean> {
  if (!canSave.value) return false
  const timezoneToSave = timezoneEditable.value ? timezone.value : ''
  saving.value = true
  submitError.value = ''
  try {
    const result = await saveBasics({ currency: currency.value, timezone: timezone.value })
    if (result.currencyTakenOver) {
      Message.info(t('firstRun.currencyTakenOver', { currency: result.currencyTakenOver }))
    }
    if (result.timezoneTakenOver) {
      // 时区首次设置即锁定：如实提示已锁定的值，而不是报一个看不懂的 409
      Message.info(t('firstRun.timezoneTakenOver', { timezone: result.timezoneTakenOver }))
    }
    if (timezoneToSave) Message.success(t('setup.timezoneSavedHint'))
    emit('saved')
    return true
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string; error_code?: string } } }
    const code = e.response?.data?.error_code
    submitError.value =
      code === 'timezone_invalid'
        ? t('setup.errors.timezone_invalid')
        : e.response?.data?.error || t('setup.errors.submitFail')
    return false
  } finally {
    saving.value = false
  }
}

defineExpose({ save, canSave, saving })
</script>

<style scoped lang="less">
.immutable-alert {
  margin-bottom: 16px;
}

.locked-value {
  // 表单项的内容区是 flex 行，要显式撑满，才能和可编辑时的选择器等宽
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;

  .arco-input-wrapper {
    flex: 1;
  }
}

.field-hint {
  font-size: 12px;
  color: var(--color-text-3);
}
</style>
