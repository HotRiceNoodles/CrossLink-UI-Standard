<template>
  <a-select
    :model-value="modelValue"
    :options="options"
    :filter-option="matchCurrency"
    :placeholder="placeholder"
    allow-create
    allow-search
    @update:model-value="emit('update:modelValue', normalize($event))"
  >
    <template #option="{ data }">
      <span class="currency-option">
        <span class="currency-option-label">{{ data.label }}</span>
        <span v-if="data.suggested" class="currency-option-tag">
          {{ t('firstRun.currencySuggested') }}
        </span>
      </span>
    </template>
  </a-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SelectOptionData } from '@arco-design/web-vue'
import { buildCurrencyOptions } from '@/utils/currency'

/**
 * 结算币种的候选下拉：常用币种按界面语言给出名称，建议币种排在最前并标「建议」。
 * 后端接受任何三位 ISO 4217 代码，所以允许输入列表之外的代码。
 * 这里不预选任何值——选不选、选什么完全由调用方的表单决定。
 */
withDefaults(defineProps<{ modelValue: string; placeholder?: string }>(), {
  placeholder: '',
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t, locale } = useI18n()

const options = computed(() => buildCurrencyOptions(locale.value))

function matchCurrency(input: string, option: SelectOptionData): boolean {
  const keyword = input.trim().toLowerCase()
  // allow-create 产生的临时选项没有 keywords：它就是用户正在输入的内容，始终匹配
  return (
    !keyword || String(option.keywords ?? '') === '' || String(option.keywords).includes(keyword)
  )
}

/** 手输的代码统一成大写；清空时 Arco 给的是 undefined。 */
function normalize(value: unknown): string {
  return value == null ? '' : String(value).trim().toUpperCase()
}
</script>

<style scoped lang="less">
.currency-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.currency-option-label {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.currency-option-tag {
  flex-shrink: 0;
  font-size: 11px;
  color: rgb(var(--cl-primary-6));
}
</style>
