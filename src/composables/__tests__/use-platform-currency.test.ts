import { describe, it, expect, vi, beforeEach } from 'vitest'
import { systemConfigApi } from '@/api/system-config'
import { usePlatformCurrency } from '../use-platform-currency'

vi.mock('@/api/system-config', () => ({
  systemConfigApi: { get: vi.fn() },
}))

const getMock = vi.mocked(systemConfigApi.get)

describe('usePlatformCurrency', () => {
  beforeEach(() => {
    getMock.mockReset()
  })

  it('并发调用只发一次请求，所有调用方共享同一个币种', async () => {
    let release: () => void = () => {}
    getMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              data: { settings: { billing_currency: 'USD' }, meta: {}, loaded_at: '' },
            })
        }),
    )

    const a = usePlatformCurrency()
    const b = usePlatformCurrency()
    expect(getMock).toHaveBeenCalledTimes(1)
    expect(a.platformCurrency).toBe(b.platformCurrency)

    release()
    await a.loadPlatformCurrency()
    expect(a.platformCurrency.value).toBe('USD')
  })

  it('配置里没有 billing_currency 时按未知币种处理', async () => {
    getMock.mockResolvedValue({ data: { settings: {} } } as never)
    const { platformCurrency, loadPlatformCurrency } = usePlatformCurrency()
    await loadPlatformCurrency()
    expect(platformCurrency.value).toBe('')
  })

  it('请求失败不抛出，且下一次调用会重试', async () => {
    getMock.mockRejectedValueOnce(new Error('network'))
    const { platformCurrency, loadPlatformCurrency } = usePlatformCurrency()
    await loadPlatformCurrency() // 复用进行中的那一次
    expect(platformCurrency.value).toBe('')

    getMock.mockResolvedValue({ data: { settings: { billing_currency: 'EUR' } } } as never)
    await loadPlatformCurrency()
    expect(getMock).toHaveBeenCalledTimes(2)
    expect(platformCurrency.value).toBe('EUR')
  })
})
