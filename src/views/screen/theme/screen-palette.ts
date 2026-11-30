/**
 * 大屏主题常量 —— 深空蓝黑底 + 电光蓝/青主色。
 * 图表 canvas 内部无法读 CSS 变量,统一从这里取,与 screen-theme.less 保持同源。
 */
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

/** Token/请求数等大数的紧凑展示(与后台口径一致:万 / M / k) */
export function compactNumber(v: number | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return '—'
  if (v >= 1e8) return (v / 1e8).toFixed(digits) + '亿'
  if (v >= 1e4) return (v / 1e4).toFixed(digits) + '万'
  if (v >= 1e3) return (v / 1e3).toFixed(digits) + 'k'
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
  if (v >= 1e4) return currency + (v / 1e4).toFixed(2) + '万'
  return currency + v.toLocaleString(undefined, { maximumFractionDigits: 2 })
}
