<template>
  <a-modal
    :visible="visible"
    :width="520"
    :title="t('setup.timezoneDialogTitle')"
    :ok-text="t('common.save')"
    :cancel-text="t('common.cancel')"
    :ok-loading="saving"
    :ok-button-props="{ disabled: !timezone }"
    :mask-closable="false"
    unmount-on-close
    @ok="save"
    @cancel="close"
  >
    <a-form :model="{}" layout="vertical">
      <a-form-item :label="t('setup.timezoneLabel')">
        <TimezoneSelect v-model="timezone" :placeholder="t('setup.timezonePlaceholder')" />
        <template #extra>
          <span class="field-hint">{{ t('setup.timezoneDialogUnset') }}</span>
        </template>
      </a-form-item>
    </a-form>
    <a-alert type="warning">{{ t('setup.timezoneDialogRestartHint') }}</a-alert>
    <a-alert v-if="submitError" type="error" class="submit-error">{{ submitError }}</a-alert>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import TimezoneSelect from '@/components/timezone-select.vue'
import { useStatsTimezone } from '@/composables/use-stats-timezone'
import { detectTimezone } from '@/utils/timezone'

/**
 * 配置统计时区。首装向导跳过、或在向导里清空了时区时，由仪表盘的提示条打开。
 */
const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: []
}>()

const { t } = useI18n()
const { saveTimezone } = useStatsTimezone()

const timezone = ref('')
const saving = ref(false)
const submitError = ref('')

watch(
  () => props.visible,
  (v) => {
    if (v) {
      // 与向导一致：默认选中浏览器所在时区，直接保存即可
      timezone.value = detectTimezone()
      submitError.value = ''
    }
  },
)

function close() {
  emit('update:visible', false)
}

async function save() {
  const zone = timezone.value.trim()
  if (!zone) return
  saving.value = true
  submitError.value = ''
  try {
    await saveTimezone(zone)
    Message.success(t('common.updateSuccess'))
    emit('saved')
    close()
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    submitError.value = e.response?.data?.error || t('setup.errors.submitFail')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="less">
.field-hint {
  font-size: 12px;
  color: var(--color-text-3);
}

.submit-error {
  margin-top: 12px;
}
</style>
