<template>
  <div class="locked-summary">
    <div class="locked-title">{{ t('firstRun.lockedTitle') }}</div>
    <div class="locked-row">
      <span class="locked-label">{{ t('setup.timezoneLabel') }}</span>
      <span class="locked-value">{{ basics.timezoneName }}</span>
      <a-tag color="gray" size="small">{{ t('firstRun.locked') }}</a-tag>
    </div>
    <div class="locked-row">
      <span class="locked-label">{{ t('firstRun.currencyLabel') }}</span>
      <span class="locked-value">{{ currencyLabel }}</span>
      <a-tag color="gray" size="small">{{ t('firstRun.locked') }}</a-tag>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFirstRunSetup } from '@/composables/use-first-run-setup'
import { getCurrencySymbol } from '@/utils/currency'

/** 首装向导完成页顶部：两项保存后不可修改的设定的汇总。 */
const { t } = useI18n()
const { basics } = useFirstRunSetup()

const currencyLabel = computed(() => {
  const code = basics.value.currencyCode
  return code ? `${code} ${getCurrencySymbol(code)}` : ''
})
</script>

<style scoped lang="less">
.locked-summary {
  padding: 12px 16px;
  margin-bottom: 20px;
  border: 1px solid var(--color-border-2);
  border-radius: var(--cl-radius-md);
}

.locked-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-1);
  margin-bottom: 8px;
}

.locked-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 28px;
  font-size: 13px;
}

.locked-label {
  flex-shrink: 0;
  width: 96px;
  color: var(--color-text-3);
}

.locked-value {
  flex: 1;
  min-width: 0;
  color: var(--color-text-1);
}
</style>
