<template>
  <a-select
    :model-value="modelValue"
    :options="timezoneOptions"
    :filter-option="matchTimezone"
    :virtual-list-props="{ height: 288, fixedSize: true, estimatedSize: 36 }"
    :placeholder="placeholder"
    allow-search
    allow-clear
    @update:model-value="emit('update:modelValue', String($event ?? ''))"
  >
    <template #option="{ data }">
      <span class="tz-option" :title="data.value">
        <span class="tz-option-name">{{ data.value }}</span>
        <span v-if="data.pinned" class="tz-option-pin">{{ t('setup.timezoneDetected') }}</span>
        <span v-if="data.offset" class="tz-option-offset">{{ data.offset }}</span>
      </span>
    </template>
  </a-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SelectOptionData } from '@arco-design/web-vue'
import { buildTimezoneOptions, detectTimezone, listTimezones } from '@/utils/timezone'

/**
 * 统计时区的下拉选择器（IANA 名称）。候选是浏览器能列出的全部时区加上 UTC / Etc/GMT，
 * 浏览器所在时区置顶；可按时区名、城市、地区、UTC 偏移搜索。
 */
withDefaults(defineProps<{ modelValue: string; placeholder?: string }>(), {
  placeholder: '',
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useI18n()

const timezoneOptions = computed(() => buildTimezoneOptions(listTimezones(), detectTimezone()))

// 搜索文本由 utils/timezone 预先拼好；空输入列出全部
function matchTimezone(input: string, option: SelectOptionData): boolean {
  const keyword = input.trim().toLowerCase()
  return !keyword || String(option.keywords ?? '').includes(keyword)
}
</script>

<style scoped lang="less">
// 每一行：时区名在左，UTC 偏移靠右对齐，方便对比
.tz-option {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  white-space: nowrap;
}

.tz-option-name {
  flex: 1;
  min-width: 0;
}

.tz-option-pin {
  flex-shrink: 0;
  font-size: 11px;
  color: rgb(var(--cl-primary-6));
}

.tz-option-offset {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-3);
}
</style>
