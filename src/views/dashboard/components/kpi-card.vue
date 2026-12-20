<template>
  <component
    :is="bare ? 'div' : ArcoCard"
    class="kpi-card"
    :class="[
      bare ? 'kpi-card-bare' : 'general-card',
      toneClass,
      accent && 'kpi-accent',
      `size-${size}`,
    ]"
  >
    <div class="kpi-body">
      <div class="kpi-inner">
        <div class="kpi-info">
          <!--
            Arco's <a-statistic> `format` prop is a *string* (dayjs pattern), not a
            function, so compact formatters can't go through it. When a `format`
            function is supplied we render the value ourselves; otherwise we lean on
            a-statistic for grouping / precision / count-up animation.
          -->
          <span v-if="isEmpty" class="kpi-value kpi-value-empty" :style="valueStyle">—</span>
          <span v-else-if="format" class="kpi-value" :style="valueStyle">
            {{ prefix }}{{ displayValue }}{{ suffix }}
          </span>
          <a-statistic
            v-else
            :value="value ?? undefined"
            :show-group-separator="true"
            :animation="true"
            :precision="precision"
            :value-style="valueStyle"
            :prefix="prefix"
            :suffix="suffix"
          />
          <span class="kpi-label">{{ label }}</span>
          <span v-if="hint" class="kpi-hint">{{ hint }}</span>
        </div>
        <div v-if="icon" class="kpi-icon">
          <component :is="icon" />
        </div>
      </div>

      <!-- primary cards only: period-over-period delta + sparkline -->
      <div v-if="size === 'lg' && (hasDelta || hasSparkline)" class="kpi-foot">
        <span
          v-if="hasDelta"
          class="delta-chip"
          :class="`delta-${deltaTone}`"
          :title="t('dashboard.vsLastPeriod')"
        >
          <span class="delta-arrow">{{ deltaUp ? '↑' : '↓' }}</span>
          {{ Math.abs(delta ?? 0).toFixed(1) }}%
        </span>
        <Sparkline
          v-if="hasSparkline"
          :data="sparkline!"
          :color="sparklineColor"
          :width="80"
          :height="26"
        />
      </div>
    </div>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Card as ArcoCard } from '@arco-design/web-vue'
import Sparkline from './sparkline.vue'

/** Semantic tones: red = errors only, orange = warnings, green = healthy, blue = neutral traffic, purple = cost. */
type Tone = 'neutral' | 'positive' | 'warning' | 'critical' | 'info'
type Size = 'lg' | 'sm'

const props = withDefaults(
  defineProps<{
    /** null/undefined = no data in range → renders an em-dash instead of a fake 0. */
    value: number | null | undefined
    label: string
    icon?: string
    tone?: Tone
    size?: Size
    precision?: number
    prefix?: string
    suffix?: string
    /** Custom compact formatter (e.g. formatTokensCompact / formatLatency). */
    format?: (value: number) => string
    hint?: string
    /** Period-over-period change, already in percentage points (e.g. 12.4 = +12.4%). */
    delta?: number
    /** For metrics where "up" is bad (latency, error rate) — flips the chip color. */
    invertTrend?: boolean
    /** Daily series for the mini sparkline. */
    sparkline?: number[]
    sparklineColor?: string
    /** Skip the a-card shell and render the inner body directly (for embedding in a larger card). */
    bare?: boolean
    /** Render a 3px left border in the tone color — for cards with no icon/sparkline to carry the tone. */
    accent?: boolean
  }>(),
  {
    tone: 'neutral',
    size: 'lg',
  },
)

const { t } = useI18n()

const isEmpty = computed(() => props.value == null || !Number.isFinite(props.value))

const displayValue = computed(() => (props.format ? props.format(props.value ?? 0) : ''))

const valueStyle = computed(() => {
  const fontSize = props.size === 'lg' ? '28px' : '20px'
  const fontWeight = props.size === 'lg' ? 700 : 600
  return { fontSize, fontWeight, lineHeight: 1.2 }
})

const hasDelta = computed(() => typeof props.delta === 'number' && Number.isFinite(props.delta))
const deltaUp = computed(() => (props.delta ?? 0) > 0)
const deltaTone = computed(() => {
  const d = props.delta ?? 0
  if (d === 0) return 'neutral'
  const goodWhenUp = !props.invertTrend
  return deltaUp.value === goodWhenUp ? 'good' : 'bad'
})

const hasSparkline = computed(() => !!props.sparkline && props.sparkline.length > 1)

const TONE_COLOR: Record<Tone, string> = {
  neutral: 'rgb(var(--cl-primary-6))',
  positive: 'rgb(var(--green-6))',
  warning: 'rgb(var(--orange-6))',
  critical: 'rgb(var(--red-6))',
  info: 'rgb(var(--purple-6))',
}

const toneClass = computed(() => `tone-${props.tone}`)
const sparklineColor = computed(() => props.sparklineColor || TONE_COLOR[props.tone])
</script>

<style scoped lang="less">
.kpi-card {
  height: 100%;
}

// bare: no a-card shell → no fill/padding/border of its own
.kpi-card-bare {
  display: block;
}

// left accent bar: tone surface for cards with no icon chip / sparkline to
// carry the color; padding keeps content off the bar (esp. in bare mode)
.kpi-accent {
  border-left: 3px solid rgb(var(--cl-primary-6));
  padding-left: 10px;
}

.tone-positive.kpi-accent {
  border-left-color: rgb(var(--green-6));
}
.tone-warning.kpi-accent {
  border-left-color: rgb(var(--orange-6));
}
.tone-critical.kpi-accent {
  border-left-color: rgb(var(--red-6));
}
.tone-info.kpi-accent {
  border-left-color: rgb(var(--purple-6));
}

.kpi-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
}

.kpi-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kpi-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

// mirrors <a-statistic> number styling for the custom-format branch
.kpi-value {
  display: block;
  color: var(--color-text-1);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.kpi-value-empty {
  color: var(--color-text-4);
}

.kpi-label {
  font-size: 13px;
  color: var(--color-text-3);
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-hint {
  font-size: 12px;
  color: var(--color-text-4);
  line-height: 1;
}

.kpi-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  :deep(.arco-icon) {
    font-size: 22px;
  }
}

.kpi-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
}

.delta-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px;
  border-radius: var(--cl-radius-md);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
}

.delta-arrow {
  font-size: 11px;
}

.delta-good {
  color: rgb(var(--green-6));
  background: rgba(var(--green-1), 0.6);
}
.delta-bad {
  color: rgb(var(--red-6));
  background: rgba(var(--red-1), 0.6);
}
.delta-neutral {
  color: var(--color-text-3);
  background: var(--color-fill-2);
}

// secondary cards: clearly more compact than the primary row
.size-sm {
  :deep(.arco-card-body) {
    padding: 14px 16px;
  }

  .kpi-icon {
    width: 36px;
    height: 36px;

    :deep(.arco-icon) {
      font-size: 18px;
    }
  }

  .kpi-label {
    font-size: 12px;
    color: var(--color-text-4);
  }
}

// tone → arco palette
.tone-neutral .kpi-icon {
  background-color: rgba(var(--cl-primary-1), 0.8);
  color: rgb(var(--cl-primary-6));
}
.tone-positive .kpi-icon {
  background-color: rgba(var(--green-1), 0.8);
  color: rgb(var(--green-6));
}
.tone-warning .kpi-icon {
  background-color: rgba(var(--orange-1), 0.8);
  color: rgb(var(--orange-6));
}
.tone-critical .kpi-icon {
  background-color: rgba(var(--red-1), 0.8);
  color: rgb(var(--red-6));
}
.tone-info .kpi-icon {
  background-color: rgba(var(--purple-1), 0.8);
  color: rgb(var(--purple-6));
}
</style>
