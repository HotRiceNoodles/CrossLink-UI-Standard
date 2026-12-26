import { describe, it, expect } from 'vitest'
import {
  COMMON_CURRENCIES,
  buildCurrencyOptions,
  currencyDisplayName,
  isCurrencyCode,
  suggestCurrency,
} from '../currency'

// 结算币种首装写入后终身锁定。向导第一步必须让用户明确选一个，
// 且不能预填默认值——之前「快速配置」不经过币种，默认 CNY 被静默锁死。

describe('isCurrencyCode', () => {
  it('接受三位字母代码，大小写不敏感', () => {
    expect(isCurrencyCode('USD')).toBe(true)
    expect(isCurrencyCode('usd')).toBe(true)
    expect(isCurrencyCode('cNy')).toBe(true)
  })

  it('拒绝其它形状', () => {
    expect(isCurrencyCode('')).toBe(false)
    expect(isCurrencyCode('US')).toBe(false)
    expect(isCurrencyCode('USDT')).toBe(false)
    expect(isCurrencyCode('US1')).toBe(false)
    expect(isCurrencyCode(' 美元')).toBe(false)
  })
})

describe('suggestCurrency', () => {
  it('按界面语言的地区给出建议币种', () => {
    expect(suggestCurrency('zh-CN')).toBe('CNY')
    expect(suggestCurrency('en-US')).toBe('USD')
    expect(suggestCurrency('ja-JP')).toBe('JPY')
    expect(suggestCurrency('ko-KR')).toBe('KRW')
    expect(suggestCurrency('de-DE')).toBe('EUR')
    expect(suggestCurrency('fr-FR')).toBe('EUR')
    expect(suggestCurrency('ar-EG')).toBe('EGP')
  })

  it('语言不带地区、或地区不在表里时没有建议', () => {
    expect(suggestCurrency('en')).toBeNull()
    expect(suggestCurrency('')).toBeNull()
    expect(suggestCurrency('xx-ZZ')).toBeNull()
  })
})

describe('currencyDisplayName', () => {
  it('用界面语言显示货币名称', () => {
    expect(currencyDisplayName('USD', 'zh-CN')).toBe('美元')
    expect(currencyDisplayName('USD', 'en-US')).toBe('US Dollar')
  })

  it('环境不支持或代码无效时退回空串，不抛出', () => {
    expect(currencyDisplayName('USD', '')).toBe('')
    expect(currencyDisplayName('', 'en-US')).toBe('')
  })
})

describe('buildCurrencyOptions', () => {
  it('列出全部常用币种，没有重复', () => {
    const options = buildCurrencyOptions('en-US')
    expect(options).toHaveLength(COMMON_CURRENCIES.length)
    expect(new Set(options.map((o) => o.value)).size).toBe(options.length)
    expect(options.map((o) => o.value)).toContain('CNY')
    expect(options.map((o) => o.value)).toContain('USD')
  })

  it('建议币种排在最前并带标记', () => {
    const options = buildCurrencyOptions('zh-CN')
    expect(options[0]).toMatchObject({ value: 'CNY', suggested: true })
    expect(options.filter((o) => o.suggested)).toHaveLength(1)
  })

  it('没有建议时保持默认顺序、都不带标记', () => {
    const options = buildCurrencyOptions('en')
    expect(options.some((o) => o.suggested)).toBe(false)
  })

  it('每项显示代码、符号和本地化名称', () => {
    const usd = buildCurrencyOptions('zh-CN').find((o) => o.value === 'USD')
    expect(usd?.label).toContain('USD')
    expect(usd?.label).toContain('$')
    expect(usd?.label).toContain('美元')
  })

  it('可按代码、名称、符号搜索', () => {
    const options = buildCurrencyOptions('zh-CN')
    const hit = (keyword: string) =>
      options.filter((o) => o.keywords.includes(keyword)).map((o) => o.value)
    expect(hit('usd')).toEqual(['USD'])
    expect(hit('美元')).toEqual(['USD'])
    expect(hit('欧元')).toEqual(['EUR'])
    expect(hit('¥')).toContain('JPY')
  })

  it('建议只影响排序，不改变候选内容', () => {
    const sorted = (locale: string) =>
      buildCurrencyOptions(locale)
        .map((o) => o.value)
        .sort()
    expect(sorted('zh-CN')).toEqual(sorted('en-US'))
    expect(sorted('en')).toEqual(sorted('en-US'))
  })
})
