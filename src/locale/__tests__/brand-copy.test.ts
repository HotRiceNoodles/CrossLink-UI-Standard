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

// Keys whose value is a link: each FAQ entry's "learn more", and the two
// links under the quick start commands.
const linkKeys = [
  ...Object.keys(enUS.home.faq.items).map((key) => `home.faq.items.${key}.href`),
  'home.quickStart.quickStartUrl',
  'home.quickStart.deploymentUrl',
]

// The repository root, or a path or an anchor inside it. Six locales link to
// README anchors (`CrossLink#quick-start`), zh-CN to files under /blob/main/.
const PROJECT_LINK = /^https:\/\/github\.com\/HotRiceNoodles\/CrossLink(\/|#|$)/

const enKeys = [
  'home.meta.title',
  'home.meta.description',
  'login.meta.title',
  'login.meta.description',
  'home.eyebrow',
  'home.quickStart.title',
  'home.quickStart.subtitle',
  'home.quickStart.prerequisite',
  'home.quickStart.quickStart',
  'home.quickStart.quickStartUrl',
  'home.quickStart.deployment',
  'home.quickStart.deploymentUrl',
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

  // Every outbound link on the public pages must point at the project
  // repository: these are the links crawlers follow to connect the brand to
  // its source. Shape only — nothing here touches the network.
  it.each(Object.entries(LOCALES))(
    '%s points every project link at the repository',
    (locale, messages) => {
      for (const key of linkKeys) {
        expect(lookup(messages, key), `${locale} ${key}`).toMatch(PROJECT_LINK)
      }
    },
  )
})

// vue-i18n gives `|`, `@`, `{` and `}` special meaning (plural forms, linked
// messages, interpolation), and `t()` silently swallows or misparses a raw one.
// `{'|'}` is the documented literal escape used for the pipe in page titles.
// Two layers of defense per key:
//   - rendered: `t()` must return the source text with the escape undone,
//     proving the escaped titles still render as intended;
//   - source: with the escape stripped, the message must contain no special
//     character at all. `t()` returns a syntactically broken message verbatim,
//     so the rendered check alone cannot catch an unpaired `{` or `}` — this can.
const SPECIAL = /[{}@|]/

describe('brand copy renders through vue-i18n unchanged', () => {
  it.each(Object.entries(LOCALES))('%s', (locale, messages) => {
    const { t, tm } = render(messages)
    const problems: string[] = []
    for (const key of renderedKeys) {
      const source = tm(key)
      if (t(key) !== source.replace("{'|'}", '|')) {
        problems.push(`${key}: t() rendered "${t(key)}" instead of "${source}"`)
      }
      if (SPECIAL.test(source.replace("{'|'}", ''))) {
        problems.push(`${key}: unescaped vue-i18n special character in "${source}"`)
      }
    }
    expect(problems, locale).toEqual([])
  })
})
