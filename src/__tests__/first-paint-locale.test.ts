import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// index.html carries an inline script that sets <html lang dir> before any app
// module loads. It duplicates the LOCALES table from src/locale/index.ts, so it
// is exercised here directly, the way a browser runs it on the first paint.
const indexHtml = readFileSync(resolve(__dirname, '../../index.html'), 'utf8').replace(
  /\r\n/g,
  '\n',
)

const firstPaintScript = indexHtml.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1]

function runFirstPaintScript(): void {
  if (!firstPaintScript) throw new Error('index.html has no inline first-paint script')
  new Function(firstPaintScript)()
}

describe('first-paint locale script in index.html', () => {
  it('applies the stored locale to <html> before the app loads', () => {
    localStorage.setItem('locale', 'ar-EG')
    runFirstPaintScript()
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    localStorage.removeItem('locale')
  })

  it('keeps the default language when the stored value is not a locale', () => {
    // `value in table` is true for names inherited from Object.prototype, and
    // reading [0] / [1] off such a value would produce lang="undefined".
    for (const stored of ['toString', 'constructor', '__proto__', 'xx-XX']) {
      localStorage.setItem('locale', stored)
      document.documentElement.lang = 'en'
      document.documentElement.dir = 'ltr'
      runFirstPaintScript()
      expect({ stored, lang: document.documentElement.lang }).toEqual({
        stored,
        lang: 'en',
      })
      expect(document.documentElement.dir).toBe('ltr')
    }
    localStorage.removeItem('locale')
  })
})
