import zhCN from '../zh-CN'
import enUS from '../en-US'
import arEG from '../ar-EG'
import koKR from '../ko-KR'
import jaJP from '../ja-JP'
import deDE from '../de-DE'
import frFR from '../fr-FR'

/** Recursively collect dotted key paths from a nested message object. */
function collectKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return []
  const out: string[] = []
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...collectKeys(v, path))
    } else {
      out.push(path)
    }
  }
  return out
}

describe('locale key parity', () => {
  const zhKeys = new Set(collectKeys(zhCN))
  const enKeys = new Set(collectKeys(enUS))
  const arKeys = new Set(collectKeys(arEG))

  it('zh-CN matches en-US', () => {
    expect([...zhKeys].filter((k) => !enKeys.has(k))).toEqual([])
    expect([...enKeys].filter((k) => !zhKeys.has(k))).toEqual([])
  })

  it('ar-EG matches en-US', () => {
    const missingFromAr = [...enKeys].filter((k) => !arKeys.has(k))
    const extraInAr = [...arKeys].filter((k) => !enKeys.has(k))
    expect({ missingFromAr, extraInAr }).toEqual({ missingFromAr: [], extraInAr: [] })
  })

  it('ko-KR matches en-US', () => {
    const koKeys = new Set(collectKeys(koKR))
    const missingFromKo = [...enKeys].filter((k) => !koKeys.has(k))
    const extraInKo = [...koKeys].filter((k) => !enKeys.has(k))
    expect({ missingFromKo, extraInKo }).toEqual({ missingFromKo: [], extraInKo: [] })
  })

  it('ja-JP matches en-US', () => {
    const jaKeys = new Set(collectKeys(jaJP))
    const missingFromJa = [...enKeys].filter((k) => !jaKeys.has(k))
    const extraInJa = [...jaKeys].filter((k) => !enKeys.has(k))
    expect({ missingFromJa, extraInJa }).toEqual({ missingFromJa: [], extraInJa: [] })
  })

  it('de-DE matches en-US', () => {
    const deKeys = new Set(collectKeys(deDE))
    const missingFromDe = [...enKeys].filter((k) => !deKeys.has(k))
    const extraInDe = [...deKeys].filter((k) => !enKeys.has(k))
    expect({ missingFromDe, extraInDe }).toEqual({ missingFromDe: [], extraInDe: [] })
  })

  it('fr-FR matches en-US', () => {
    const frKeys = new Set(collectKeys(frFR))
    const missingFromFr = [...enKeys].filter((k) => !frKeys.has(k))
    const extraInFr = [...frKeys].filter((k) => !enKeys.has(k))
    expect({ missingFromFr, extraInFr }).toEqual({ missingFromFr: [], extraInFr: [] })
  })
})
