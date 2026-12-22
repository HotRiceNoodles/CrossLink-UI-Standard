import { describe, it, expect } from 'vitest'
import {
  PRICE_PER_MILLION_PRECISION,
  formatPricePerMillion,
  toPricePerMillion,
  toPricePerThousand,
} from '../price'

// 后端（DECIMAL(10,6)、接口、计费公式）统一按每千 Token 计价；
// 前端按每百万 Token 录入与展示。两端的单位约定只经由这里换算。

describe('toPricePerMillion', () => {
  it('每千 0.0014 → 每百万 1.4', () => {
    expect(toPricePerMillion(0.0014)).toBe(1.4)
  })

  it('小数位原样保留：每千 0.000125 → 每百万 0.125', () => {
    expect(toPricePerMillion(0.000125)).toBe(0.125)
  })

  it('浮点乘法不留尾数：0.003 × 1000 是 3 而不是 3.0000000000000004', () => {
    expect(toPricePerMillion(0.003)).toBe(3)
    expect(String(toPricePerMillion(0.003))).toBe('3')
  })

  it('null / undefined 原样透传（未设置的价格不变成 0）', () => {
    expect(toPricePerMillion(null)).toBeNull()
    expect(toPricePerMillion(undefined)).toBeUndefined()
    expect(toPricePerMillion(0)).toBe(0)
  })
})

describe('toPricePerThousand', () => {
  it('每百万 1.4 → 每千 0.0014', () => {
    expect(toPricePerThousand(1.4)).toBe(0.0014)
  })

  it('每百万 21 → 每千 0.021', () => {
    expect(toPricePerThousand(21)).toBe(0.021)
  })

  it('null / undefined 原样透传', () => {
    expect(toPricePerThousand(null)).toBeNull()
    expect(toPricePerThousand(undefined)).toBeUndefined()
    expect(toPricePerThousand(0)).toBe(0)
  })
})

describe('price round trip', () => {
  it('表单录入的每百万价格提交后原样回到同一展示值', () => {
    for (const perMillion of [0.001, 0.075, 0.125, 1.4, 2.1, 15, 9999.999]) {
      expect(toPricePerMillion(toPricePerThousand(perMillion))).toBe(perMillion)
    }
  })

  it('换算结果落在后端 DECIMAL(10,6) 的精度内', () => {
    for (const perMillion of [0.001, 0.075, 1.4, 9999.999]) {
      expect(String(toPricePerThousand(perMillion))).toMatch(/^\d+(\.\d{1,6})?$/)
    }
  })
})

describe('每百万的录入精度', () => {
  it('3 位小数 = 每千 6 位小数（DECIMAL(10,6)）的同一粒度', () => {
    expect(PRICE_PER_MILLION_PRECISION).toBe(3)
    // 再多一位就存不下了：0.0001 / 1M = 0.0000001 / 1K
    expect(toPricePerThousand(0.0001)).toBe(0)
  })
})

describe('formatPricePerMillion', () => {
  it('带部署币种符号，去掉多余的尾零', () => {
    expect(formatPricePerMillion(0.0014, 'CNY')).toBe('¥1.4')
    expect(formatPricePerMillion(0.000075, 'USD')).toBe('$0.075')
    expect(formatPricePerMillion(0.003, 'EUR')).toBe('€3')
  })

  it('未设置的价格显示为占位符而不是 ¥0', () => {
    expect(formatPricePerMillion(null, 'CNY')).toBe('—')
    expect(formatPricePerMillion(undefined, 'CNY')).toBe('—')
    expect(formatPricePerMillion(0, 'CNY')).toBe('¥0')
  })

  it('币种未知时沿用 currency 工具的默认符号', () => {
    expect(formatPricePerMillion(0.0014, '')).toBe('¥1.4')
  })
})
