/**
 * 统计时区的候选数据。
 *
 * 时区本身是 IANA 名称（后端用 time.LoadLocation 校验，任何合法名称都接受）；
 * 这里负责把浏览器能列出的全部时区整理成可搜索、可浏览的选项。
 */

/** 浏览器不支持 Intl.supportedValuesOf（Chrome < 99 / Safari < 15.4 / Firefox < 93）时的内置列表。 */
export const FALLBACK_TIMEZONES: string[] = [
  // 非洲
  'Africa/Cairo',
  'Africa/Casablanca',
  'Africa/Johannesburg',
  'Africa/Lagos',
  'Africa/Nairobi',
  // 美洲
  'America/Anchorage',
  'America/Argentina/Buenos_Aires',
  'America/Bogota',
  'America/Caracas',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/New_York',
  'America/Phoenix',
  'America/Santiago',
  'America/Sao_Paulo',
  'America/Toronto',
  'America/Vancouver',
  // 亚洲
  'Asia/Almaty',
  'Asia/Bangkok',
  'Asia/Dhaka',
  'Asia/Dubai',
  'Asia/Hong_Kong',
  'Asia/Istanbul',
  'Asia/Jakarta',
  'Asia/Jerusalem',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Kuala_Lumpur',
  'Asia/Manila',
  'Asia/Riyadh',
  'Asia/Seoul',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Asia/Taipei',
  'Asia/Tehran',
  'Asia/Tokyo',
  // 欧洲
  'Europe/Amsterdam',
  'Europe/Athens',
  'Europe/Berlin',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Kyiv',
  'Europe/Lisbon',
  'Europe/London',
  'Europe/Madrid',
  'Europe/Moscow',
  'Europe/Paris',
  'Europe/Rome',
  'Europe/Stockholm',
  'Europe/Warsaw',
  'Europe/Zurich',
  // 大洋洲
  'Australia/Brisbane',
  'Australia/Melbourne',
  'Australia/Perth',
  'Australia/Sydney',
  'Pacific/Auckland',
  'Pacific/Fiji',
  // 其它
  'Atlantic/Reykjavik',
  'Indian/Maldives',
]

/**
 * 始终并入候选的时区。浏览器的 Intl.supportedValuesOf('timeZone') 不列出 UTC 和
 * Etc/GMT±N（Chromium 把它们当作别名藏了起来），但它们是合法的 IANA 名称，
 * 而且 UTC 是服务器部署最常用的选择。Etc/GMT 的 POSIX 符号是反的：
 * Etc/GMT-8 实际是 UTC+8。
 */
export const EXTRA_TIMEZONES: string[] = [
  'UTC',
  ...Array.from({ length: 12 }, (_, i) => `Etc/GMT+${i + 1}`),
  ...Array.from({ length: 14 }, (_, i) => `Etc/GMT-${i + 1}`),
]

// 地区的展示顺序：UTC 最先，然后是用户最多的几个大洲；表里没有的地区排在最后。
const REGION_ORDER = [
  '',
  'Asia',
  'Europe',
  'America',
  'Australia',
  'Pacific',
  'Africa',
  'Atlantic',
  'Arctic',
  'Indian',
  'Antarctica',
  'Etc',
]

function regionRank(region: string): number {
  const i = REGION_ORDER.indexOf(region)
  return i === -1 ? REGION_ORDER.length : i
}

/** 时区名的第一段：America/New_York 和 America/Indiana/Vevay 的地区都是 America；UTC 这类没有斜杠的为空串。 */
function regionOf(zone: string): string {
  const slash = zone.indexOf('/')
  return slash === -1 ? '' : zone.slice(0, slash)
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

/** 候选时区：浏览器能列出的全部 IANA 时区（列不出时用内置列表），再加上 EXTRA_TIMEZONES。 */
export function listTimezones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  let zones = FALLBACK_TIMEZONES
  if (typeof intl.supportedValuesOf === 'function') {
    try {
      zones = intl.supportedValuesOf('timeZone')
    } catch {
      // 落到内置列表
    }
  }
  return [...new Set([...zones, ...EXTRA_TIMEZONES])]
}

/**
 * 某时区在给定时刻相对 UTC 的偏移（分钟）。无效时区返回 null。
 *
 * 做法是把同一时刻在该时区的墙上时间当作 UTC 再相减——只依赖各浏览器都有的
 * formatToParts，不需要较新的 timeZoneName: 'longOffset'。
 */
export function timezoneOffsetMinutes(zone: string, at: Date = new Date()): number | null {
  if (!zone) return null
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    // RangeError：不是合法的时区名
    return null
  }
  const parts: Record<string, number> = {}
  for (const part of formatter.formatToParts(at)) {
    parts[part.type] = Number(part.value)
  }
  // 个别引擎在午夜给出 hour = 24，等价于当天的 24:00
  const wallClockAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour % 24,
    parts.minute,
    parts.second,
  )
  // formatToParts 不带毫秒，比较前把基准时刻的毫秒去掉
  const wholeSecond = at.getTime() - at.getMilliseconds()
  return Math.round((wallClockAsUtc - wholeSecond) / 60000)
}

/** 「UTC+08:00」形式的偏移标签；无效时区返回 null。 */
export function timezoneOffsetLabel(zone: string, at: Date = new Date()): string | null {
  const minutes = timezoneOffsetMinutes(zone, at)
  if (minutes === null) return null
  const sign = minutes < 0 ? '-' : '+'
  const abs = Math.abs(minutes)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

export interface TimezoneOption {
  /** IANA 名称，提交给后端的值 */
  value: string
  /** 列表里显示的文字 */
  label: string
  /** 最后一段，下划线换成空格：America/New_York → New York */
  city: string
  /** 第一段：America；UTC 这类没有斜杠的为空串 */
  region: string
  /** 当前的 UTC 偏移；算不出时为 null */
  offset: string | null
  /** 小写的搜索文本：时区名、城市、地区、偏移 */
  keywords: string
  /** 浏览器所在时区，排在列表最前 */
  pinned: boolean
}

/**
 * 把时区列表整理成下拉选项：浏览器所在时区排在最前，其余按地区、名称排序。
 *
 * @param zones 候选时区
 * @param detected 浏览器检测到的时区；无效或为空时不置顶
 * @param at 计算偏移用的时刻（夏令时地区随日期不同）
 */
export function buildTimezoneOptions(
  zones: string[],
  detected: string,
  at: Date = new Date(),
): TimezoneOption[] {
  const unique = [...new Set(zones)]
  const pinned = detected && timezoneOffsetMinutes(detected, at) !== null ? detected : ''
  const rest = unique.filter((z) => z !== pinned).sort(byRegionThenName)
  return (pinned ? [pinned, ...rest] : rest).map((zone) => toOption(zone, at, zone === pinned))
}

function byRegionThenName(a: string, b: string): number {
  const rank = regionRank(regionOf(a)) - regionRank(regionOf(b))
  return rank || a.localeCompare(b)
}

function toOption(zone: string, at: Date, pinned: boolean): TimezoneOption {
  const region = regionOf(zone)
  const city = zone.slice(zone.lastIndexOf('/') + 1).replace(/_/g, ' ')
  const offset = timezoneOffsetLabel(zone, at)
  // UTC-05:00 也搜得到 "utc-5"
  const shortOffset = offset?.replace(/^UTC([+-])0(\d):00$/, 'UTC$1$2') ?? ''
  const keywords = [zone, city, region, offset ?? '', shortOffset].join(' ').toLowerCase()
  return {
    value: zone,
    label: offset ? `${zone} · ${offset}` : zone,
    city,
    region,
    offset,
    keywords,
    pinned,
  }
}
