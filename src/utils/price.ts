import { getCurrencySymbol } from './currency'

/**
 * 模型价格的单位换算。
 *
 * 后端三处都按每千 Token 计价：存储列 DECIMAL(10,6)、/models 接口的
 * input_price / output_price、以及所有计费公式（price × tokens / 1000）。
 * 前端按每百万 Token 录入和展示，两端的单位约定只经由这里换算——
 * 任何新的价格出入口都必须走这两个函数，不要在调用处手写 ×1000 / ÷1000。
 */
const THOUSANDS_PER_MILLION = 1000

/**
 * 每百万的录入小数位。每千 6 位小数（DECIMAL(10,6)）= 每百万 3 位小数，
 * 再精细的值后端存不下，会在入库时被静默舍入。
 */
export const PRICE_PER_MILLION_PRECISION = 3

/** 后端的每千单价 → 前端展示/录入的每百万单价。null / undefined 原样透传。 */
export function toPricePerMillion<T extends number | null | undefined>(pricePerThousand: T) {
  if (pricePerThousand == null) return pricePerThousand
  // 直接相乘会带浮点尾数（0.003 × 1000 = 3.0000000000000004），按粒度取整
  return Number((pricePerThousand * THOUSANDS_PER_MILLION).toFixed(PRICE_PER_MILLION_PRECISION))
}

/** 前端录入的每百万单价 → 提交给后端的每千单价。null / undefined 原样透传。 */
export function toPricePerThousand<T extends number | null | undefined>(pricePerMillion: T) {
  if (pricePerMillion == null) return pricePerMillion
  return Number((pricePerMillion / THOUSANDS_PER_MILLION).toFixed(6))
}

/** 「¥1.4」形式的每百万单价；未设置的价格显示占位符，而不是 ¥0。 */
export function formatPricePerMillion(
  pricePerThousand: number | null | undefined,
  currency?: string | null,
): string {
  const perMillion = toPricePerMillion(pricePerThousand)
  if (perMillion == null) return '—'
  return `${getCurrencySymbol(currency)}${perMillion}`
}
