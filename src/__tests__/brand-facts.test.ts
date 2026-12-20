import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '../..')
// core.autocrlf turns every text file into CRLF on a fresh Windows checkout,
// so compare against LF-normalised content only.
const read = (file: string) => readFileSync(resolve(root, file), 'utf8').replace(/\r\n/g, '\n')
const indexHtml = read('index.html')
// Tag assertions run on a copy where the whitespace between tags and between
// attributes is collapsed, so they do not depend on how prettier wraps <head>.
// Attribute values (and the JSON-LD block) are left as written.
const indexHtmlTags = indexHtml.replace(/>\s+</g, '> <').replace(/"\s+(?=[\w:-]+=")/g, '" ')

const POSITIONING =
  'CrossLink is an open-source control hub for enterprise AI that makes every AI call secure, governable, and traceable.'

function ldJson(): Record<string, unknown> {
  const match = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('index.html has no JSON-LD block')
  return JSON.parse(match[1])
}

describe('static brand facts in index.html', () => {
  it('has the brand-first title and the positioning statement as description', () => {
    expect(indexHtmlTags).toContain('<title>CrossLink | Enterprise AI Control Hub</title>')
    expect(indexHtmlTags).toContain(`name="description" content="${POSITIONING}"`)
  })

  it('declares Open Graph and Twitter cards', () => {
    for (const tag of [
      'property="og:type" content="website"',
      'property="og:site_name" content="CrossLink"',
      'property="og:title" content="CrossLink | Enterprise AI Control Hub"',
      'property="og:image" content="/og-cover.jpg"',
      'name="twitter:card" content="summary_large_image"',
    ]) {
      expect(indexHtmlTags).toContain(tag)
    }
  })

  it('defaults the SPA shell to noindex; public pages opt back in at runtime', () => {
    expect(indexHtmlTags).toContain('name="robots" content="noindex, follow"')
    expect(indexHtmlTags).not.toContain('content="index, follow"')
  })

  it('describes CrossLink as a free open-source application and links the Chinese name to it', () => {
    const ld = ldJson()
    expect(ld['@type']).toBe('SoftwareApplication')
    expect(ld.name).toBe('CrossLink')
    expect(ld.alternateName).toBe('搭桥')
    expect(ld.description).toBe(POSITIONING)
    expect(ld.license).toBe('https://www.apache.org/licenses/LICENSE-2.0')
    expect(ld.url).toBe('https://github.com/HotRiceNoodles/CrossLink')
    expect(ld).toMatchObject({ offers: { price: '0' } })
  })

  it('ships the share image within the size budget', () => {
    const size = readFileSync(resolve(root, 'public/og-cover.jpg')).length
    expect(size).toBeLessThan(300 * 1024)
  })

  it('ships robots.txt that lets every crawler in', () => {
    expect(read('public/robots.txt')).toContain('User-agent: *\nAllow: /')
    expect(read('public/robots.txt')).not.toContain('Disallow: /')
  })

  it('ships llms.txt with the brand facts and the project links', () => {
    const llms = read('public/llms.txt')
    expect(llms.startsWith('# CrossLink')).toBe(true)
    expect(llms).toContain(POSITIONING)
    expect(llms).toContain('https://github.com/HotRiceNoodles/CrossLink')
  })
})
