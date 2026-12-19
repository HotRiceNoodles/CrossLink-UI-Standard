import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import enUS from '../en-US'
import zhCN from '../zh-CN'
import arEG from '../ar-EG'
import koKR from '../ko-KR'
import jaJP from '../ja-JP'
import deDE from '../de-DE'
import frFR from '../fr-FR'

const CJK = /[\u4e00-\u9fff]/

const LOCALES: Record<string, typeof enUS> = {
  'en-US': enUS,
  'zh-CN': zhCN,
  'ar-EG': arEG,
  'ko-KR': koKR,
  'ja-JP': jaJP,
  'de-DE': deDE,
  'fr-FR': frFR,
}

const faqKeys = Object.keys(enUS.home.faq.items).flatMap((key) => [
  `home.faq.items.${key}.q`,
  `home.faq.items.${key}.a`,
  `home.faq.items.${key}.href`,
])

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
]

// Every key added for the public home / login pages, checked for Chinese
// characters and for lossless rendering below.
const renderedKeys = [...enKeys, ...faqKeys]

/** Resolve a dotted key path in a nested message object. */
function lookup(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const part of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur
}

/** Build a real vue-i18n instance so `t()` compiles the messages like the app does. */
function render(messages: typeof enUS) {
  const i18n = createI18n({ legacy: false, locale: 'test', messages: { test: messages } })
  return {
    t: (key: string) => i18n.global.t(key),
    tm: (key: string) => i18n.global.tm(key) as string,
  }
}

describe('brand copy', () => {
  it('keeps English copy free of Chinese characters', () => {
    for (const key of renderedKeys) {
      // The second argument labels the assertion so a failure names the offending copy.
      expect(lookup(enUS, key), key).not.toMatch(CJK)
    }
  })

  it('leads every public title and description with the brand name', () => {
    const en = render(enUS)
    const zh = render(zhCN)
    expect(en.t('home.meta.title')).toMatch(/^CrossLink \| /)
    expect(en.t('home.meta.description').startsWith('CrossLink is')).toBe(true)
    expect(en.t('login.meta.title').endsWith('| CrossLink')).toBe(true)
    expect(zh.t('home.meta.title').startsWith('搭桥 CrossLink')).toBe(true)
    expect(zh.t('home.meta.description').startsWith('搭桥（CrossLink）')).toBe(true)
  })

  it('has six FAQ items in display order', () => {
    expect(Object.keys(enUS.home.faq.items)).toEqual([
      'what',
      'providers',
      'deploy',
      'license',
      'data',
      'sdk',
    ])
  })
})

// vue-i18n gives `|`, `@`, `{` and `}` special meaning (plural forms, linked
// messages, interpolation). A raw one in a message is silently swallowed or
// misparsed by `t()`, so every public string must render back to its source
// text. `{'|'}` is the documented literal escape and is undone here.
describe('brand copy renders through vue-i18n unchanged', () => {
  it.each(Object.entries(LOCALES))('%s', (locale, messages) => {
    const { t, tm } = render(messages)
    for (const key of renderedKeys) {
      expect(t(key), `${locale} ${key}`).toBe(tm(key).replace("{'|'}", '|'))
    }
  })
})
