import { describe, expect, it } from 'vitest'
import enUS from '../en-US'
import zhCN from '../zh-CN'

const CJK = /[一-鿿]/

const enKeys = [
  'home.meta.title',
  'home.meta.description',
  'login.meta.title',
  'login.meta.description',
  'home.eyebrow',
  'home.quickStart.title',
  'home.quickStart.subtitle',
  'home.quickStart.prerequisite',
  'home.faq.title',
  'home.faq.learnMore',
  ...Object.keys(enUS.home.faq.items).flatMap((key) => [
    `home.faq.items.${key}.q`,
    `home.faq.items.${key}.a`,
  ]),
]

function get(obj: Record<string, unknown>, path: string): string {
  return path.split('.').reduce<any>((o, k) => o[k], obj)
}

describe('brand copy', () => {
  it('keeps English copy free of Chinese characters', () => {
    for (const key of enKeys) {
      // 第二个参数是断言说明，出错时能直接看到是哪条文案含中文
      expect(get(enUS as never, key), key).not.toMatch(CJK)
    }
  })

  it('leads every public title and description with the brand name', () => {
    expect(enUS.home.meta.title).toMatch(/^CrossLink \| /)
    expect(enUS.home.meta.description.startsWith('CrossLink is')).toBe(true)
    expect(enUS.login.meta.title.endsWith('| CrossLink')).toBe(true)
    expect(zhCN.home.meta.title.startsWith('搭桥 CrossLink')).toBe(true)
    expect(zhCN.home.meta.description.startsWith('搭桥（CrossLink）')).toBe(true)
  })

  it('has six FAQ items', () => {
    expect(Object.keys(enUS.home.faq.items)).toHaveLength(6)
  })
})
