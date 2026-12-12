<template>
  <div class="range-toolbar">
    <!-- Preset ranges: no item highlighted while a custom range is active -->
    <a-radio-group type="button" :model-value="presetValue" @change="onPresetChange">
      <a-radio v-for="opt in RANGE_OPTIONS" :key="opt.value" :value="opt.value">
        {{ t(opt.labelKey) }}
      </a-radio>
    </a-radio-group>

    <!-- Custom range: controlled — only updates when a valid span is picked -->
    <a-range-picker
      class="range-picker"
      :model-value="pickerValue"
      format="YYYY-MM-DD"
      :placeholder="[t('dashboard.range.custom'), t('dashboard.range.custom')]"
      :disabled-date="isDateDisabled"
      @change="onRangeChange"
    />

    <label class="compare-toggle">
      {{ t('dashboard.compareLastPeriod') }}
      <a-switch :model-value="compare" size="small" @change="onCompareChange" />
    </label>

    <!-- Tooltip only when there is a timestamp; otherwise it would repeat the visible label -->
    <a-tooltip v-if="lastUpdated" :content="t('dashboard.refreshedAt', { time: lastUpdated })">
      <a-button :loading="loading" @click="emit('refresh')">
        <template #icon>
          <icon-sync />
        </template>
        {{ t('dashboard.refresh') }}
      </a-button>
    </a-tooltip>
    <a-button v-else :loading="loading" @click="emit('refresh')">
      <template #icon>
        <icon-sync />
      </template>
      {{ t('dashboard.refresh') }}
    </a-button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import dayjs from 'dayjs'
import { RANGE_OPTIONS, MAX_RANGE_DAYS } from '../composables/use-range'
import type { RangeMode, RangePreset } from '../composables/use-range'

const props = withDefaults(
  defineProps<{
    mode: RangeMode
    compare: boolean
    loading?: boolean
    lastUpdated?: string
  }>(),
  { loading: false, lastUpdated: undefined },
)

const emit = defineEmits<{
  'update:mode': [RangeMode]
  'update:compare': [boolean]
  refresh: []
}>()

const { t } = useI18n()

/** Highlighted preset, or '' when a custom range is active (nothing selected). */
const presetValue = computed(() => (props.mode.type === 'preset' ? props.mode.preset : ''))

/** Picker only shows dates in custom mode; presets keep it empty via the placeholder. */
const pickerValue = computed(() =>
  props.mode.type === 'custom'
    ? [dayjs(props.mode.start).toDate(), dayjs(props.mode.end).toDate()]
    : undefined,
)

function isDateDisabled(current: Date) {
  const d = dayjs(current)
  // /usage/daily 只支持止于今天的最长 90 天滚动窗口：
  // 晚于今天或早于 today-(MAX_RANGE_DAYS-1) 的日期选了也拿不到数据，直接禁选。
  // 选择窗口受限后，任何自定义区间都落在后端可达范围内。
  return (
    d.isAfter(dayjs().endOf('day')) ||
    d.isBefore(
      dayjs()
        .subtract(MAX_RANGE_DAYS - 1, 'day')
        .startOf('day'),
    )
  )
}

function onPresetChange(value: string | number | boolean) {
  emit('update:mode', { type: 'preset', preset: value as RangePreset })
}

function onRangeChange(values: (string | number | Date | undefined)[] | undefined) {
  if (!values || values.length !== 2 || !values[0] || !values[1]) return
  const start = dayjs(values[0])
  const end = dayjs(values[1])
  // Guard against Arco odd paths emitting a reversed range
  if (end.isBefore(start)) return
  if (end.diff(start, 'day') + 1 > MAX_RANGE_DAYS) {
    // Controlled picker: not emitting reverts the input to the current range.
    // useRange.setCustom clamps as well, but it is never reached from here.
    Message.warning(t('dashboard.range.maxDays', { n: MAX_RANGE_DAYS }))
    return
  }
  emit('update:mode', {
    type: 'custom',
    start: start.format('YYYY-MM-DD'),
    end: end.format('YYYY-MM-DD'),
  })
}

function onCompareChange(value: string | number | boolean) {
  emit('update:compare', Boolean(value))
}
</script>

<style scoped lang="less">
.range-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.range-picker {
  width: 260px;
}

.compare-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  cursor: pointer;
  white-space: nowrap;
  color: var(--color-text-2);
  user-select: none;
}
</style>
