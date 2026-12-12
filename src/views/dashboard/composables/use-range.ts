import { ref, computed, readonly } from 'vue'
import dayjs from 'dayjs'
import type { DataLensTimeRange } from '@/types'

export type RangePreset = 'today' | '7d' | '30d' | '90d'

/** Preset selection, or an explicit [start, end] date range (YYYY-MM-DD). */
export type RangeMode =
  | { type: 'preset'; preset: RangePreset }
  | { type: 'custom'; start: string; end: string }

export interface RangeOption {
  value: RangePreset
  labelKey: string
}

export const RANGE_OPTIONS: RangeOption[] = [
  { value: 'today', labelKey: 'dashboard.range.today' },
  { value: '7d', labelKey: 'dashboard.range.7d' },
  { value: '30d', labelKey: 'dashboard.range.30d' },
  { value: '90d', labelKey: 'dashboard.range.90d' },
]

/** Upper bound for custom ranges (Task 7's date picker enforces the same limit). */
export const MAX_RANGE_DAYS = 90

/**
 * Length for the /usage/daily fetch. The endpoint only accepts a `days` count
 * and always returns a trailing window ending TODAY, so the window must reach
 * back far enough to cover the selected range start (`daysBack` = distance
 * from today to the range start, inclusive). Compare mode doubles the span so
 * the previous period arrives in the same response. Presets keep the old
 * behavior because daysBack === spanDays there. Ranges older than
 * MAX_RANGE_DAYS days are unreachable by backend design; the picker blocks
 * selecting them, the clamp here is defense in depth.
 */
export function dailyFetchDays(spanDays: number, daysBack: number, compare: boolean): number {
  const need = Math.max(spanDays * (compare ? 2 : 1), daysBack)
  return Math.min(Math.max(need, 1), MAX_RANGE_DAYS)
}

const PRESET_DAYS: Record<RangePreset, number> = {
  today: 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
}

const DATALENS_PRESET: Record<
  Exclude<RangePreset, 'today'>,
  'last_7d' | 'last_30d' | 'last_90d'
> = {
  '7d': 'last_7d',
  '30d': 'last_30d',
  '90d': 'last_90d',
}

/**
 * Dashboard time-range selector state.
 *
 * Drives three downstream contracts from one selection (preset or custom):
 *  - `days` for `/usage/daily` and `/usage/models` (custom ranges clamp to [1, 90])
 *  - `{ start_date, end_date }` (YYYY-MM-DD) for `/usage/stats`
 *  - a DataLens `time_range` object (preset, or absolute for "today"/custom)
 */
export function useRange(
  defaultPreset: RangePreset = '7d',
  now: () => dayjs.Dayjs = () => dayjs(),
) {
  const mode = ref<RangeMode>({ type: 'preset', preset: defaultPreset })
  const compare = ref(false)

  function setPreset(p: RangePreset) {
    mode.value = { type: 'preset', preset: p }
  }

  /**
   * Switch to a custom range. Invalid dates are rejected (state untouched);
   * ranges longer than MAX_RANGE_DAYS keep `end` and pull `start` in, so every
   * derived value (days / dateBounds / prevDateBounds) stays consistent.
   */
  function setCustom(start: string, end: string) {
    const s = dayjs(start)
    const e = dayjs(end)
    if (!s.isValid() || !e.isValid()) return
    const clampedStart =
      e.diff(s, 'day') + 1 > MAX_RANGE_DAYS ? e.subtract(MAX_RANGE_DAYS - 1, 'day') : s
    mode.value = {
      type: 'custom',
      start: clampedStart.format('YYYY-MM-DD'),
      end: e.format('YYYY-MM-DD'),
    }
  }

  /** Window length in days (custom = inclusive end-start+1; setCustom already clamps). */
  const spanDays = computed(() => {
    if (mode.value.type === 'preset') return PRESET_DAYS[mode.value.preset]
    return dayjs(mode.value.end).diff(dayjs(mode.value.start), 'day') + 1
  })

  // Redundant defense: setCustom normalizes, so custom spans are already in [1, MAX_RANGE_DAYS].
  const days = computed(() => Math.min(Math.max(spanDays.value, 1), MAX_RANGE_DAYS))

  /** YYYY-MM-DD bounds for the /usage/stats `start_date`/`end_date` params. */
  const dateBounds = computed(() => {
    if (mode.value.type === 'custom') {
      return { start_date: mode.value.start, end_date: mode.value.end }
    }
    const end = now()
    const start = end.subtract(spanDays.value - 1, 'day')
    return {
      start_date: start.format('YYYY-MM-DD'),
      end_date: end.format('YYYY-MM-DD'),
    }
  })

  /**
   * Same-length window immediately before the current period, for period-over-
   * period deltas. End of the previous window is the day before `dateBounds.start`.
   */
  const prevDateBounds = computed(() => {
    const curStart = dayjs(dateBounds.value.start_date)
    const prevEnd = curStart.subtract(1, 'day')
    const prevStart = prevEnd.subtract(spanDays.value - 1, 'day')
    return {
      start_date: prevStart.format('YYYY-MM-DD'),
      end_date: prevEnd.format('YYYY-MM-DD'),
    }
  })

  /** DataLens time_range — "today" has no preset and custom is explicit, so both use absolute bounds. */
  const datalensTimeRange = computed<DataLensTimeRange>(() => {
    if (mode.value.type === 'custom') {
      return {
        type: 'absolute',
        start: dayjs(mode.value.start).startOf('day').toISOString(),
        end: dayjs(mode.value.end).endOf('day').toISOString(),
      }
    }
    if (mode.value.preset === 'today') {
      // Single now() read — two calls could straddle midnight.
      const n = now()
      return {
        type: 'absolute',
        start: n.startOf('day').toISOString(),
        end: n.toISOString(),
      }
    }
    return { type: 'preset', preset: DATALENS_PRESET[mode.value.preset] }
  })

  return {
    mode: readonly(mode),
    compare,
    setPreset,
    setCustom,
    days,
    dateBounds,
    prevDateBounds,
    datalensTimeRange,
  }
}
