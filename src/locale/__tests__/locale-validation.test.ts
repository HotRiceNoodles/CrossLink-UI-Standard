import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-i18n')>()
  return {
    ...actual,
    // Keep the test independent of vue-i18n's own warnings for unknown locales.
    createI18n: vi.fn((options: Record<string, unknown>) => actual.createI18n(options)),
  }
})

describe('locale validation', () => {
  it('falls back to English for names inherited from Object.prototype', async () => {
    const locale = await import('@/locale')
    // `value in LOCALES` is true for these; they are not locales.
    locale.changeLanguage('constructor')
    expect(locale.getCurrentLocale()).toBe('en-US')
    expect(locale.isRTL('toString')).toBe(false)
    locale.changeLanguage('ar-EG')
    expect(locale.getCurrentLocale()).toBe('ar-EG')
    expect(locale.isRTL('ar-EG')).toBe(true)
    locale.changeLanguage('en-US')
  })

  it('ignores such a value found in localStorage at startup', async () => {
    vi.resetModules()
    localStorage.setItem('locale', 'toString')
    const locale = await import('@/locale')
    expect(locale.getCurrentLocale()).toBe('en-US')
    localStorage.removeItem('locale')
  })
})
