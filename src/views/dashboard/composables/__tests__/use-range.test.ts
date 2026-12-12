import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { useRange } from '../use-range'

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

    it('clamps custom days to [1, 90]', () => {
      const { days, setCustom } = useRange('7d', NOW)
      setCustom('2026-01-01', '2026-12-12') // ~346 days
      expect(days.value).toBe(90)
      setCustom('2026-12-12', '2026-11-01') // inverted range
      expect(days.value).toBe(1)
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
