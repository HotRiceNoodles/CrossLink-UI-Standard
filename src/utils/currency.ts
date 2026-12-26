/**
 * 货币符号。没收录的币种原样显示代码。
 *
 * JPY 与 CNY 同为「¥」：单币种设计下一个部署只有一种结算币种，不会同屏出现。
 */
const SYMBOLS: Record<string, string> = {
  CNY: '¥',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  HKD: 'HK$',
  TWD: 'NT$',
  KRW: '₩',
  SGD: 'S$',
  AUD: 'A$',
  CAD: 'CA$',
  NZD: 'NZ$',
  CHF: 'CHF',
  INR: '₹',
  IDR: 'Rp',
  MYR: 'RM',
  THB: '฿',
  VND: '₫',
  PHP: '₱',
  AED: 'د.إ',
  SAR: 'SR',
  RUB: '₽',
  BRL: 'R$',
  MXN: 'MX$',
  ZAR: 'R',
  TRY: '₺',
  ILS: '₪',
  SEK: 'kr',
  NOK: 'kr',
  DKK: 'kr',
  PLN: 'zł',
}

export function getCurrencySymbol(currency?: string | null): string {
  if (!currency) return '¥'
  return SYMBOLS[currency.toUpperCase()] ?? currency
}

/** 常用币种，按代码排列。后端接受任何合法的三位 ISO 4217 代码，这只是候选列表。 */
export const COMMON_CURRENCIES: readonly string[] = [
  'AED',
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'DKK',
  'EUR',
  'GBP',
  'HKD',
  'IDR',
  'ILS',
  'INR',
  'JPY',
  'KRW',
  'MXN',
  'MYR',
  'NOK',
  'NZD',
  'PHP',
  'PLN',
  'RUB',
  'SAR',
  'SEK',
  'SGD',
  'THB',
  'TRY',
  'TWD',
  'USD',
  'VND',
  'ZAR',
]

// 界面语言的地区 → 当地币种。只用来给建议，不替用户做选择。
const REGION_CURRENCY: Record<string, string> = {
  AE: 'AED',
  AR: 'ARS',
  AT: 'EUR',
  AU: 'AUD',
  BE: 'EUR',
  BD: 'BDT',
  BR: 'BRL',
  CA: 'CAD',
  CH: 'CHF',
  CL: 'CLP',
  CN: 'CNY',
  CO: 'COP',
  DE: 'EUR',
  DK: 'DKK',
  EG: 'EGP',
  ES: 'EUR',
  FI: 'EUR',
  FR: 'EUR',
  GB: 'GBP',
  GR: 'EUR',
  HK: 'HKD',
  ID: 'IDR',
  IE: 'EUR',
  IL: 'ILS',
  IN: 'INR',
  IT: 'EUR',
  JP: 'JPY',
  KE: 'KES',
  KR: 'KRW',
  MX: 'MXN',
  MY: 'MYR',
  NG: 'NGN',
  NL: 'EUR',
  NO: 'NOK',
  NZ: 'NZD',
  PH: 'PHP',
  PK: 'PKR',
  PL: 'PLN',
  PT: 'EUR',
  RU: 'RUB',
  SA: 'SAR',
  SE: 'SEK',
  SG: 'SGD',
  TH: 'THB',
  TR: 'TRY',
  TW: 'TWD',
  US: 'USD',
  VN: 'VND',
  ZA: 'ZAR',
}

/** 合法的 ISO 4217 形状：恰好三个字母。与后端 ValidCurrencyCode 的宽松口径一致。 */
export function isCurrencyCode(value: string): boolean {
  return /^[A-Za-z]{3}$/.test(value)
}

/** 按界面语言的地区猜测用户最可能用的币种；猜不出时为 null。 */
export function suggestCurrency(locale: string): string | null {
  const region = locale
    .trim()
    .toUpperCase()
    .match(/-([A-Z]{2})$/)?.[1]
  return (region && REGION_CURRENCY[region]) || null
}

/** 货币名称的本地化写法（依赖浏览器的 Intl.DisplayNames）；不支持时为空串。 */
export function currencyDisplayName(code: string, locale: string): string {
  if (!code || !locale) return ''
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code.toUpperCase()) ?? ''
  } catch {
    return ''
  }
}

export interface CurrencyOption {
  value: string
  /** 「USD $ · 美元」 */
  label: string
  /** 小写的搜索文本 */
  keywords: string
  /** 按界面语言建议的币种，排在最前；只是建议，不会自动选中 */
  suggested: boolean
}

/** 结算币种的候选：常用币种加上建议币种（若不在常用列表里）。 */
export function buildCurrencyOptions(locale: string): CurrencyOption[] {
  const suggested = suggestCurrency(locale)
  const codes = [...new Set([suggested, ...COMMON_CURRENCIES].filter((c): c is string => !!c))]
  return codes.map((code) => {
    const symbol = getCurrencySymbol(code)
    const name = currencyDisplayName(code, locale)
    return {
      value: code,
      label: name ? `${code} ${symbol} · ${name}` : `${code} ${symbol}`,
      keywords: `${code} ${symbol} ${name}`.toLowerCase(),
      suggested: code === suggested,
    }
  })
}
