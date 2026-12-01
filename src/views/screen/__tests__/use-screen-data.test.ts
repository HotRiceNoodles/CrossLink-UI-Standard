import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest'
import { useScreenData } from '../composables/use-screen-data'
import { SOURCES } from '../data/sources'

// Mock 全部数据源 fetcher,测试只关心调度/退避/代数逻辑
vi.mock('../data/sources', async () => {
  const actual = await vi.importActual<typeof import('../data/sources')>('../data/sources')
  return {
    ...actual,
    SOURCES: Object.fromEntries(
      Object.entries(actual.SOURCES).map(([k, v]) => [
        k,
        { ...v, fetcher: vi.fn().mockResolvedValue({ ok: k }) },
      ]),
    ),
  }
})

const fetcherOf = (key: string) => SOURCES[key as keyof typeof SOURCES].fetcher as Mock

describe('useScreenData', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    // fetcher 是模块级共享 mock:重置并恢复默认实现,避免跨用例泄漏
    Object.entries(SOURCES).forEach(([k, s]) => {
      const f = s.fetcher as Mock
      f.mockReset()
      f.mockResolvedValue({ ok: k })
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('start 立即拉取一轮所有数据源', async () => {
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    Object.keys(SOURCES).forEach((k) => expect(fetcherOf(k)).toHaveBeenCalled())
    expect(d.store.stats1d.data).toEqual({ ok: 'stats1d' })
    expect(d.lastRefreshAt.value).toBeTypeOf('number')
    d.stop()
  })

  it('everyNTicks>1 的源按倍频调度:普通 tick 不再拉取', async () => {
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    const dailyCalls = fetcherOf('daily30').mock.calls.length
    expect(dailyCalls).toBe(1)
    // 第 2~19 轮(daily30.everyNTicks=20)不应再拉
    await vi.advanceTimersByTimeAsync(1000 * 5)
    expect(fetcherOf('daily30').mock.calls.length).toBe(1)
    // stats1d 每轮都拉
    expect(fetcherOf('stats1d').mock.calls.length).toBeGreaterThanOrEqual(6)
    d.stop()
  })

  it('单源失败不拖垮整轮:成功源正常落地,失败源记录 error', async () => {
    fetcherOf('stats1d').mockRejectedValueOnce(new Error('boom'))
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(d.store.stats1d.error).toBe('boom')
    expect(d.store.stats1d.data).toBeUndefined()
    expect(d.store.daily30.data).toEqual({ ok: 'daily30' })
    d.stop()
  })

  it('连续失败 ≥3 次进入退避,成功后恢复', async () => {
    let fail = true
    fetcherOf('stats1d').mockImplementation(() =>
      fail ? Promise.reject(new Error('down')) : Promise.resolve({ ok: 'stats1d' }),
    )
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(3000) // 第 2、3、4 轮 → failStreak=4
    expect(d.store.stats1d.failStreak).toBeGreaterThanOrEqual(3)
    expect(d.store.stats1d.backing).toBe(true)
    const callsAtBackoff = fetcherOf('stats1d').mock.calls.length

    // 退避期:普通 tick 不拉
    await vi.advanceTimersByTimeAsync(2000)
    expect(fetcherOf('stats1d').mock.calls.length).toBe(callsAtBackoff)

    // 恢复 + 第 20 tick 退避拉取成功 → 立即脱离退避
    fail = false
    await vi.advanceTimersByTimeAsync(1000 * 30)
    expect(d.store.stats1d.backing).toBe(false)
    expect(d.store.stats1d.error).toBeUndefined()
    d.stop()
  })

  it('stop 后递增代数:陈旧响应不落地', async () => {
    // holder 对象:避免 let 闭包赋值被 TS 流程分析收窄成 null
    const gate: { release: ((v: unknown) => void) | null } = { release: null }
    fetcherOf('stats1d').mockImplementation(
      () =>
        new Promise<unknown>((res) => {
          gate.release = res
        }),
    )
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    d.stop() // 首轮还在飞行中
    gate.release?.({ stale: true })
    await Promise.resolve()
    expect(d.store.stats1d.data).toBeUndefined()
  })

  it('setIntervalMs 切换周期后按新周期轮询(回归:旧实现闭包捕获 15s 不变)', async () => {
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    const before = fetcherOf('stats1d').mock.calls.length

    // 切到 5s:此后 4s 内应有 ~1 轮(旧周期 1s 会是 ~4 轮)
    d.setIntervalMs(5000)
    await vi.advanceTimersByTimeAsync(0) // 切换即补一轮
    expect(fetcherOf('stats1d').mock.calls.length).toBe(before + 1)
    await vi.advanceTimersByTimeAsync(4000)
    expect(fetcherOf('stats1d').mock.calls.length).toBe(before + 1)
    await vi.advanceTimersByTimeAsync(1000) // 满 5s
    expect(fetcherOf('stats1d').mock.calls.length).toBe(before + 2)
    d.stop()
  })

  it('document.hidden 时跳过 tick,恢复可见立即补一轮', async () => {
    const d = useScreenData({ intervalMs: 1000 })
    d.start()
    await vi.advanceTimersByTimeAsync(0)
    const before = fetcherOf('stats1d').mock.calls.length

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetcherOf('stats1d').mock.calls.length).toBe(before)

    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(fetcherOf('stats1d').mock.calls.length).toBe(before + 1)
    d.stop()
  })
})
