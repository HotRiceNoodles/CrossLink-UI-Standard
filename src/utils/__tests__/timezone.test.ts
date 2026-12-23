import { describe, it, expect, afterEach } from 'vitest'
import {
  EXTRA_TIMEZONES,
  FALLBACK_TIMEZONES,
  buildTimezoneOptions,
  detectTimezone,
  listTimezones,
  timezoneOffsetLabel,
  timezoneOffsetMinutes,
} from '../timezone'

// 统计时区的候选列表。向导里原来是一个按输入做子串过滤的自动补全：
// 输入框预填了浏览器时区，下拉里就只剩这一个选项。

const WINTER = new Date('2026-01-15T12:00:00.000Z')
const SUMMER = new Date('2026-07-15T12:00:00.000Z')

const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
const realSupportedValuesOf = intl.supportedValuesOf

afterEach(() => {
  intl.supportedValuesOf = realSupportedValuesOf
})

describe('timezoneOffsetMinutes', () => {
  it('整点时区', () => {
    expect(timezoneOffsetMinutes('Asia/Shanghai', WINTER)).toBe(480)
    expect(timezoneOffsetMinutes('UTC', WINTER)).toBe(0)
    expect(timezoneOffsetMinutes('America/Los_Angeles', WINTER)).toBe(-480)
  })

  it('半小时 / 45 分钟时区', () => {
    expect(timezoneOffsetMinutes('Asia/Kolkata', WINTER)).toBe(330)
    expect(timezoneOffsetMinutes('Pacific/Chatham', WINTER)).toBe(825)
  })

  it('有夏令时的时区随日期变化', () => {
    expect(timezoneOffsetMinutes('America/New_York', WINTER)).toBe(-300)
    expect(timezoneOffsetMinutes('America/New_York', SUMMER)).toBe(-240)
    expect(timezoneOffsetMinutes('Europe/London', WINTER)).toBe(0)
    expect(timezoneOffsetMinutes('Europe/London', SUMMER)).toBe(60)
  })

  it('无效时区返回 null 而不是抛出', () => {
    expect(timezoneOffsetMinutes('Mars/Olympus', WINTER)).toBeNull()
    expect(timezoneOffsetMinutes('', WINTER)).toBeNull()
  })
})

describe('timezoneOffsetLabel', () => {
  it('格式为 UTC±HH:MM', () => {
    expect(timezoneOffsetLabel('Asia/Shanghai', WINTER)).toBe('UTC+08:00')
    expect(timezoneOffsetLabel('America/New_York', WINTER)).toBe('UTC-05:00')
    expect(timezoneOffsetLabel('Asia/Kolkata', WINTER)).toBe('UTC+05:30')
    expect(timezoneOffsetLabel('UTC', WINTER)).toBe('UTC+00:00')
  })

  it('无效时区没有偏移标签', () => {
    expect(timezoneOffsetLabel('Mars/Olympus', WINTER)).toBeNull()
  })
})

describe('listTimezones', () => {
  it('浏览器支持时给出全部 IANA 时区，且都是合法名称', () => {
    const zones = listTimezones()
    expect(zones.length).toBeGreaterThan(300)
    expect(zones).toContain('Asia/Shanghai')
    expect(zones).toContain('America/New_York')
    expect(zones).toContain('Europe/Paris')
    // 浏览器的列表里没有这两个：服务器部署最常用的 UTC 必须能选到
    expect(zones).toContain('UTC')
    expect(zones).toContain('Etc/GMT-8')
    expect(new Set(zones).size).toBe(zones.length)
    for (const zone of zones) {
      expect(timezoneOffsetMinutes(zone, WINTER), zone).not.toBeNull()
    }
  })

  it('浏览器不支持 supportedValuesOf 时退回内置列表，覆盖各大洲', () => {
    intl.supportedValuesOf = undefined
    const zones = listTimezones()
    expect(zones).toEqual([...FALLBACK_TIMEZONES, ...EXTRA_TIMEZONES])
    const regions = new Set(zones.map((z) => z.split('/')[0]))
    for (const region of ['Africa', 'America', 'Asia', 'Australia', 'Europe', 'Pacific']) {
      expect(regions.has(region), region).toBe(true)
    }
    expect(zones).toContain('UTC')
  })

  it('supportedValuesOf 抛出时同样退回内置列表', () => {
    intl.supportedValuesOf = () => {
      throw new RangeError('unsupported')
    }
    const zones = listTimezones()
    expect(zones).toEqual([...FALLBACK_TIMEZONES, ...EXTRA_TIMEZONES])
    expect(new Set(zones).size).toBe(zones.length)
  })
})

describe('detectTimezone', () => {
  it('返回浏览器所在时区', () => {
    expect(detectTimezone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
})

describe('buildTimezoneOptions', () => {
  const zones = ['UTC', 'Asia/Shanghai', 'Asia/Tokyo', 'Europe/Paris', 'America/New_York']

  it('浏览器所在时区排在最前，其余按地区、名称排序', () => {
    const values = buildTimezoneOptions(zones, 'America/New_York', WINTER).map((o) => o.value)
    expect(values[0]).toBe('America/New_York')
    expect(values.slice(1)).toEqual(['UTC', 'Asia/Shanghai', 'Asia/Tokyo', 'Europe/Paris'])
  })

  it('每个选项带城市、地区和当时的 UTC 偏移', () => {
    const tokyo = buildTimezoneOptions(zones, '', SUMMER).find((o) => o.value === 'Asia/Tokyo')
    expect(tokyo).toMatchObject({
      value: 'Asia/Tokyo',
      city: 'Tokyo',
      region: 'Asia',
      offset: 'UTC+09:00',
    })
    expect(tokyo?.label).toContain('Asia/Tokyo')
    expect(tokyo?.label).toContain('UTC+09:00')
  })

  it('下划线写成空格，便于按城市名搜索', () => {
    const ny = buildTimezoneOptions(zones, '', WINTER).find((o) => o.value === 'America/New_York')
    expect(ny?.city).toBe('New York')
  })

  it('城市、地区、时区名、偏移都能搜到', () => {
    const options = buildTimezoneOptions(zones, '', WINTER)
    const search = (keyword: string) =>
      options.filter((o) => o.keywords.includes(keyword.toLowerCase())).map((o) => o.value)
    expect(search('tokyo')).toEqual(['Asia/Tokyo'])
    expect(search('new york')).toEqual(['America/New_York'])
    expect(search('asia')).toEqual(['Asia/Shanghai', 'Asia/Tokyo'])
    expect(search('europe/')).toEqual(['Europe/Paris'])
    expect(search('utc-5')).toEqual(['America/New_York'])
    expect(search('上海')).toEqual([])
  })

  it('检测到的时区不在列表里时追加到最前，而不是丢掉', () => {
    const values = buildTimezoneOptions(['UTC'], 'Asia/Taipei', WINTER).map((o) => o.value)
    expect(values).toEqual(['Asia/Taipei', 'UTC'])
  })

  it('检测到的时区无效时列表照常排序，不追加', () => {
    const values = buildTimezoneOptions(zones, 'Mars/Olympus', WINTER).map((o) => o.value)
    expect(values).toEqual([
      'UTC',
      'Asia/Shanghai',
      'Asia/Tokyo',
      'Europe/Paris',
      'America/New_York',
    ])
  })

  it('三段式时区名按第一段归到所属地区，不会被排到列表末尾', () => {
    const nested = ['Europe/Paris', 'America/Indiana/Vevay', 'America/New_York', 'Etc/UTC']
    const values = buildTimezoneOptions(nested, '', WINTER).map((o) => o.value)
    // 地区顺序 Asia → Europe → America → … → Etc；Vevay 紧跟同地区的 New_York
    expect(values).toEqual(['Europe/Paris', 'America/Indiana/Vevay', 'America/New_York', 'Etc/UTC'])
    expect(buildTimezoneOptions(nested, '', WINTER).find((o) => o.city === 'Vevay')).toMatchObject({
      region: 'America',
      city: 'Vevay',
    })
  })

  it('UTC 排在地区分组之前，Etc/GMT 系列排在最后', () => {
    const values = buildTimezoneOptions(
      ['Etc/GMT-8', 'Antarctica/Vostok', 'UTC', 'Asia/Tokyo'],
      '',
      WINTER,
    ).map((o) => o.value)
    expect(values).toEqual(['UTC', 'Asia/Tokyo', 'Antarctica/Vostok', 'Etc/GMT-8'])
  })

  it('只有浏览器所在时区带置顶标记', () => {
    const options = buildTimezoneOptions(zones, 'Asia/Tokyo', WINTER)
    expect(options.filter((o) => o.pinned).map((o) => o.value)).toEqual(['Asia/Tokyo'])
    expect(buildTimezoneOptions(zones, '', WINTER).some((o) => o.pinned)).toBe(false)
  })

  it('Etc/GMT 的 POSIX 符号是反的：Etc/GMT-8 实际是 UTC+8', () => {
    const etc = buildTimezoneOptions(['Etc/GMT-8'], '', WINTER)[0]
    expect(etc.offset).toBe('UTC+08:00')
  })
})
