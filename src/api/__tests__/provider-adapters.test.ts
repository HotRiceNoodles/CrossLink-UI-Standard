import { describe, it, expect, vi } from 'vitest'
import { get } from '../interceptor'
import { providerApi } from '../provider'

// 钉住接线：适配器列表在接口封装处排序，所有下拉共用这份顺序。
// 只测排序函数不够——函数写了但没接上时，函数自己的测试照样是绿的。

vi.mock('../interceptor', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))

describe('providerApi.adapters', () => {
  it('后端按字母序返回，封装后最常用的两个在前、其余保持原顺序', async () => {
    vi.mocked(get).mockResolvedValue({
      data: [
        { type: 'anthropic', meta: { display_name: 'Anthropic' } },
        { type: 'azure_openai', meta: { display_name: 'Azure OpenAI' } },
        { type: 'mock', meta: { display_name: 'Mock' } },
        { type: 'ollama', meta: { display_name: 'Ollama' } },
        { type: 'openai_compatible', meta: { display_name: 'OpenAI Compatible' } },
      ],
    } as never)

    const res = await providerApi.adapters()

    expect(res.data.map((a) => a.type)).toEqual([
      'openai_compatible',
      'anthropic',
      'azure_openai',
      'mock',
      'ollama',
    ])
    expect(res.data[0].display_name).toBe('OpenAI Compatible')
  })

  it('接口没返回数据时是空列表', async () => {
    vi.mocked(get).mockResolvedValue({ data: null } as never)
    const res = await providerApi.adapters()
    expect(res.data).toEqual([])
  })
})
