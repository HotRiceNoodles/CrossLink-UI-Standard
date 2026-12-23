import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readinessApi } from '@/api/readiness'
import { setupApi } from '@/api/setup'
import type { ReadinessCheck, ReadinessReport } from '@/types'

// 首装向导结束后，界面上原本没有配置统计时区的入口。
// 这里根据配置体检报告判断「是否还没配置」，并复用向导的 apply 接口写入。

vi.mock('@/api/readiness', () => ({ readinessApi: { get: vi.fn() } }))
vi.mock('@/api/setup', () => ({ setupApi: { apply: vi.fn(), skip: vi.fn() } }))

const reportWith = (check: Partial<ReadinessCheck> | null): ReadinessReport => ({
  generated_at: '',
  tier: 'community',
  setup_needed: false,
  summary: { danger: 0, warn: 0, info: 0, ok: 0 },
  checks: check
    ? [
        {
          id: 'timezone_configured',
          severity: 'info',
          title_key: 'doctor.check.timezone.title',
          detail_key: 'doctor.check.timezone.unset',
          ...check,
        },
      ]
    : [],
})

/** 模块级状态是共享的：每个用例重新加载模块，拿到干净的状态 */
async function fresh() {
  vi.resetModules()
  return import('../use-stats-timezone')
}

describe('timezoneStateFromReport', () => {
  it('体检报告说未配置时才是 unset', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith({ detail_key: 'doctor.check.timezone.unset' }))).toBe(
      'unset',
    )
  })

  it('已配置（无论是否与配置文件一致）都算 configured', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith({ detail_key: 'doctor.check.timezone.ok' }))).toBe(
      'configured',
    )
    expect(
      timezoneStateFromReport(reportWith({ detail_key: 'doctor.check.timezone.mismatch' })),
    ).toBe('configured')
  })

  it('报告里没有这一项、或报告拿不到时是 unknown，不冒充未配置', async () => {
    const { timezoneStateFromReport } = await fresh()
    expect(timezoneStateFromReport(reportWith(null))).toBe('unknown')
    expect(timezoneStateFromReport(null)).toBe('unknown')
  })
})

describe('useStatsTimezone', () => {
  beforeEach(() => {
    vi.mocked(readinessApi.get).mockReset()
    vi.mocked(setupApi.apply).mockReset()
  })

  it('加载后反映体检报告的结论', async () => {
    vi.mocked(readinessApi.get).mockResolvedValue({
      data: reportWith({ detail_key: 'doctor.check.timezone.unset' }),
    })
    const { useStatsTimezone } = await fresh()
    const { timezoneState, loadTimezoneState } = useStatsTimezone()
    expect(timezoneState.value).toBe('unknown')
    await loadTimezoneState()
    expect(timezoneState.value).toBe('unset')
  })

  it('并发加载只发一次请求', async () => {
    vi.mocked(readinessApi.get).mockResolvedValue({
      data: reportWith({ detail_key: 'doctor.check.timezone.ok' }),
    })
    const { useStatsTimezone } = await fresh()
    useStatsTimezone().loadTimezoneState()
    await useStatsTimezone().loadTimezoneState()
    expect(readinessApi.get).toHaveBeenCalledTimes(1)
  })

  it('请求失败时保持 unknown，不弹误导性的提示', async () => {
    vi.mocked(readinessApi.get).mockRejectedValue(new Error('network'))
    const { useStatsTimezone } = await fresh()
    const { timezoneState, loadTimezoneState } = useStatsTimezone()
    await loadTimezoneState()
    expect(timezoneState.value).toBe('unknown')
  })

  it('保存只提交时区，不动基础 URL、不生成密钥', async () => {
    vi.mocked(setupApi.apply).mockResolvedValue({
      data: { applied: {}, restart_recommended: false },
    })
    const { useStatsTimezone } = await fresh()
    const { timezoneState, saveTimezone } = useStatsTimezone()
    await saveTimezone('Europe/Paris')
    expect(setupApi.apply).toHaveBeenCalledTimes(1)
    expect(setupApi.apply).toHaveBeenCalledWith({
      timezone: 'Europe/Paris',
      base_url: '',
      generate_encryption_key: false,
      status: 'done',
    })
    expect(timezoneState.value).toBe('configured')
  })

  it('保存失败时状态不变，错误交给调用方提示', async () => {
    vi.mocked(setupApi.apply).mockRejectedValue(new Error('bad timezone'))
    const { useStatsTimezone } = await fresh()
    const { timezoneState, saveTimezone } = useStatsTimezone()
    await expect(saveTimezone('Mars/Olympus')).rejects.toThrow('bad timezone')
    expect(timezoneState.value).toBe('unknown')
  })
})
