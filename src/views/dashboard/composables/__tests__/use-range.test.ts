import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { dailyFetchDays, useRange } from '../use-range'

const NOW = () => dayjs('2026-12-12T10:00:00')

describe('useRange', () => {
  describe('preset mode', () => {
    it.each([
      ['today', 1],
      ['7d', 7],
      ['30d', 30],
      ['90d', 90],
    ] as const)('maps preset %s to %s day(s)', (preset, expectedDays) => {
      const { days } = useRange(preset, NOW)
      expect(days.value).toBe(expectedDays)
    })

    it('derives dateBounds from the injected now()', () => {
      const { dateBounds } = useRange('7d', NOW)
      expect(dateBounds.value).toEqual({
        start_date: '2026-12-06',
        end_date: '2026-12-12',
      })
    })

    it('derives the equal-length previous window ending the day before start', () => {
      const { prevDateBounds } = useRange('7d', NOW)
      expect(prevDateBounds.value).toEqual({
        start_date: '2026-11-29',
        end_date: '2026-12-05',
      })
    })

    it('maps non-today presets to DataLens presets', () => {
      const { datalensTimeRange } = useRange('30d', NOW)
      expect(datalensTimeRange.value).toEqual({ type: 'preset', preset: 'last_30d' })
    })

    it('maps "today" to an absolute range from start of day to now', () => {
      const { datalensTimeRange } = useRange('today', NOW)
      expect(datalensTimeRange.value).toEqual({
        type: 'absolute',
        start: NOW().startOf('day').toISOString(),
        end: NOW().toISOString(),
      })
    })
  })

  describe('custom mode', () => {
    it('defaults to preset mode with compare off', () => {
      const { mode, compare } = useRange('7d', NOW)
      expect(mode.value).toEqual({ type: 'preset', preset: '7d' })
      expect(compare.value).toBe(false)
    })

    it('setCustom switches mode and passes dateBounds through untouched', () => {
      const { mode, dateBounds, setCustom } = useRange('7d', NOW)
      setCustom('2026-11-01', '2026-11-10')
      expect(mode.value).toEqual({ type: 'custom', start: '2026-11-01', end: '2026-11-10' })
      expect(dateBounds.value).toEqual({
        start_date: '2026-11-01',
        end_date: '2026-11-10',
      })
    })

    it('derives days as inclusive end-start+1', () => {
      const { days, setCustom } = useRange('7d', NOW)
      setCustom('2026-11-01', '2026-11-10')
      expect(days.value).toBe(10)
      setCustom('2026-11-05', '2026-11-05')
      expect(days.value).toBe(1)
    })

    it('clamps custom ranges over MAX_RANGE_DAYS by pulling start in, keeping end', () => {
      const { mode, days, dateBounds, prevDateBounds, setCustom } = useRange('7d', NOW)
      setCustom('2026-01-01', '2026-12-12') // ~346 days → last 90 days ending 2026-12-12
      expect(mode.value).toEqual({ type: 'custom', start: '2026-09-14', end: '2026-12-12' })
      expect(days.value).toBe(90)
      // All derived values agree on the clamped window: bounds match mode,
      // and the previous window is the equal-length 90 days before it.
      expect(dateBounds.value).toEqual({ start_date: '2026-09-14', end_date: '2026-12-12' })
      expect(prevDateBounds.value).toEqual({ start_date: '2026-06-16', end_date: '2026-09-13' })
    })

    it('clamps inverted custom ranges to 1 day', () => {
      const { days, setCustom } = useRange('7d', NOW)
      setCustom('2026-12-12', '2026-11-01')
      expect(days.value).toBe(1)
    })

    it('rejects invalid dates without touching state', () => {
      const { mode, days, datalensTimeRange, setCustom } = useRange('7d', NOW)
      const before = {
        mode: { ...mode.value },
        days: days.value,
        tr: { ...datalensTimeRange.value },
      }
      setCustom('garbage', '2026-11-10')
      setCustom('2026-11-01', 'not-a-date')
      expect(mode.value).toEqual(before.mode)
      expect(days.value).toBe(before.days)
      expect(datalensTimeRange.value).toEqual(before.tr)
    })

    it('derives the equal-length previous window for custom ranges', () => {
      const { prevDateBounds, setCustom } = useRange('7d', NOW)
      setCustom('2026-11-01', '2026-11-10')
      expect(prevDateBounds.value).toEqual({
        start_date: '2026-10-22',
        end_date: '2026-10-31',
      })
    })

    it('maps custom ranges to an absolute DataLens range (start 00:00, end 23:59:59)', () => {
      const { datalensTimeRange, setCustom } = useRange('7d', NOW)
      setCustom('2026-11-01', '2026-11-10')
      expect(datalensTimeRange.value).toEqual({
        type: 'absolute',
        start: dayjs('2026-11-01').startOf('day').toISOString(),
        end: dayjs('2026-11-10').endOf('day').toISOString(),
      })
    })
  })

  describe('mode transitions', () => {
    it('setPreset switches back from custom to preset mode', () => {
      const { mode, days, setCustom, setPreset } = useRange('7d', NOW)
      setCustom('2026-11-01', '2026-11-10')
      setPreset('30d')
      expect(mode.value).toEqual({ type: 'preset', preset: '30d' })
      expect(days.value).toBe(30)
    })
  })
})

describe('dailyFetchDays', () => {
  it('presets keep the span (doubled when comparing)', () => {
    // 预设区间 daysBack === spanDays，行为与旧实现一致
    expect(dailyFetchDays(1, 1, false)).toBe(1)
    expect(dailyFetchDays(7, 7, false)).toBe(7)
    expect(dailyFetchDays(7, 7, true)).toBe(14)
    expect(dailyFetchDays(30, 30, true)).toBe(60)
    // 90d 对比的双倍窗口被 clamp 到 90（后端上限），对比期不完整 → delta 无数据
    expect(dailyFetchDays(90, 90, true)).toBe(90)
  })

  it('custom recent range: double span wins over daysBack', () => {
    // 12/08–12/12（span 5，距今天 5 天）
    expect(dailyFetchDays(5, 5, false)).toBe(5)
    expect(dailyFetchDays(5, 5, true)).toBe(10)
  })

  it('custom historical range within 90d: window extends to cover range start', () => {
    // 12/01–12/05（span 5，但今天 12/12，daysBack=12）→ 窗口必须到 12/01
    expect(dailyFetchDays(5, 12, false)).toBe(12)
    expect(dailyFetchDays(5, 12, true)).toBe(12) // max(10, 12)
  })

  it('clamps to [1, MAX_RANGE_DAYS]', () => {
    expect(dailyFetchDays(5, 120, false)).toBe(90) // 超过后端可达范围的兜底
    expect(dailyFetchDays(1, 1, false)).toBe(1)
  })
})
