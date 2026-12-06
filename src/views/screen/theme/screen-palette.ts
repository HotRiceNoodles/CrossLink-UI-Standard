/**
 * 大屏主题常量 —— 深空蓝黑底 + 电光蓝/青主色。
 * 图表 canvas 内部无法读 CSS 变量,统一从这里取,与 screen-theme.less 保持同源。
 */
import { getCurrentLocale } from '@/locale'

export const SCREEN_COLORS = {
  bg: '#060b16',
  ink1: '#eaf2ff',
  ink2: '#a8bcd9',
  ink3: '#63789c',
  grid: 'rgba(120, 175, 255, 0.08)',
  axis: 'rgba(120, 175, 255, 0.22)',
  blue: '#4c9aff',
  cyan: '#22d3ee',
  orange: '#fb923c',
  violet: '#a78bfa',
  green: '#34d399',
  red: '#ff6b6b',
  yellow: '#fbbf24',
  magenta: '#e879f9',
  ok: '#34d399',
  warn: '#fbbf24',
  crit: '#ff6b6b',
} as const

/** 分类色固定顺序(donut/链路按序取用,不循环) */
export const CATEGORY_ORDER = [
  SCREEN_COLORS.blue,
  SCREEN_COLORS.cyan,
  SCREEN_COLORS.orange,
  SCREEN_COLORS.violet,
  SCREEN_COLORS.green,
  SCREEN_COLORS.yellow,
  SCREEN_COLORS.magenta,
]

/** 供应商 → 稳定色(按名称哈希取分类色,刷新/排序不换色) */
export function stableColor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return CATEGORY_ORDER[h % CATEGORY_ORDER.length]
}

/** 紧凑数字单位表(阈值从大到小)。zh-CN 用 万/亿(与后台口径一致),其余语言用 K/M/B。 */
function numberUnits(): Array<[number, string]> {
  return getCurrentLocale() === 'zh-CN'
    ? [
        [1e8, '亿'],
        [1e4, '万'],
        [1e3, 'k'],
      ]
    : [
        [1e9, 'B'],
        [1e6, 'M'],
        [1e3, 'K'],
      ]
}

/** 金额单位表:zh 保持 万/亿 两档(千元级用完整数字更精确),其余语言用 K/M/B。 */
function costUnits(): Array<[number, string]> {
  return getCurrentLocale() === 'zh-CN'
    ? [
        [1e8, '亿'],
        [1e4, '万'],
      ]
    : [
        [1e9, 'B'],
        [1e6, 'M'],
        [1e3, 'K'],
      ]
}

/** Token/请求数等大数的紧凑展示,单位随 UI 语言切换 */
export function compactNumber(v: number | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return '—'
  for (const [threshold, unit] of numberUnits()) {
    if (v >= threshold) return (v / threshold).toFixed(digits) + unit
  }
  return String(Math.round(v))
}

export function compactTokens(v: number | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B'
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M'
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K'
  return String(Math.round(v))
}

export function compactCost(v: number | undefined, currency = '¥'): string {
  if (v == null || !Number.isFinite(v)) return '—'
  for (const [threshold, unit] of costUnits()) {
    if (v >= threshold) return currency + (v / threshold).toFixed(2) + unit
  }
  return currency + v.toLocaleString(undefined, { maximumFractionDigits: 2 })
}
