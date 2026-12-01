import { reactive, readonly, ref } from 'vue'
import { SOURCES, type SourceKey } from '../data/sources'

export interface SourceState {
  data?: unknown
  error?: string
  /** 最近一次成功时间(ms epoch) */
  updatedAt?: number
  failStreak: number
  /** 连续失败 ≥3 后进入退避(20 tick ≈ 5min),成功立即恢复 */
  backing: boolean
}

export interface ScreenDataOptions {
  /** 轮询周期,默认 15s */
  intervalMs?: number
}

/**
 * 大屏统一轮询时钟 —— 单 timer,所有数据源按注册表的 everyNTicks 倍频调度,
 * 一轮内 allSettled 并发拉取,单源失败不影响其余源。
 *
 * 挂墙健壮性:
 *  - document.hidden 时暂停轮询,恢复可见立即补一轮
 *  - 连续失败 ≥3 次退避到 20 tick,成功后恢复
 *  - stop()/start() 之间递增代数计数,陈旧响应落地时被丢弃
 */
export function useScreenData(options: ScreenDataOptions = {}) {
  // 可变:顶栏切换刷新频率时由 setIntervalMs 更新并重启时钟
  let intervalMs = options.intervalMs ?? 15_000
  const store = reactive<Record<string, SourceState>>({})
  Object.keys(SOURCES).forEach((k) => {
    store[k] = { failStreak: 0, backing: false }
  })

  const lastRefreshAt = ref<number | undefined>(undefined)
  let timer: ReturnType<typeof setInterval> | null = null
  let tick = 0
  let generation = 0
  let inFlight: Promise<void> | null = null

  function dueSources(): SourceKey[] {
    return (Object.keys(SOURCES) as SourceKey[]).filter((key) => {
      const every = SOURCES[key].everyNTicks
      const st = store[key]
      if (st.backing) return tick % 20 === 0
      return tick % every === 0
    })
  }

  async function runRound(gen: number) {
    const keys = dueSources()
    if (!keys.length) return
    await Promise.allSettled(
      keys.map(async (key) => {
        try {
          const data = await SOURCES[key].fetcher()
          if (gen !== generation) return // 已切换代数,丢弃陈旧响应
          store[key].data = data
          store[key].error = undefined
          store[key].updatedAt = Date.now()
          store[key].failStreak = 0
          store[key].backing = false
        } catch (e) {
          if (gen !== generation) return
          const st = store[key]
          st.failStreak += 1
          st.error = e instanceof Error ? e.message : String(e)
          if (st.failStreak >= 3) st.backing = true
        }
      }),
    )
    if (gen !== generation) return
    lastRefreshAt.value = Date.now()
  }

  function tickOnce() {
    tick += 1
    const gen = generation
    if (inFlight) return // 上一轮未完成(慢网络),跳过本轮而非堆叠
    inFlight = runRound(gen).finally(() => {
      if (gen === generation) inFlight = null
    })
  }

  function start() {
    if (timer) return
    generation += 1
    const gen = generation
    tick = 0
    // 立即首轮 + 周期轮询
    inFlight = runRound(gen).finally(() => {
      if (gen === generation) inFlight = null
    })
    timer = setInterval(() => {
      if (document.hidden) return
      tickOnce()
    }, intervalMs)
    document.addEventListener('visibilitychange', onVisible)
  }

  function onVisible() {
    if (!document.hidden && timer) tickOnce()
  }

  function stop() {
    generation += 1
    if (timer) clearInterval(timer)
    timer = null
    inFlight = null
    document.removeEventListener('visibilitychange', onVisible)
  }

  /** 手动立即刷新(不改变周期) */
  function refreshNow() {
    stop()
    start()
  }

  /** 切换轮询周期并立即按新周期重启时钟 */
  function setIntervalMs(ms: number) {
    intervalMs = ms
    refreshNow()
  }

  return { store: readonly(store), lastRefreshAt, start, stop, refreshNow, setIntervalMs }
}
