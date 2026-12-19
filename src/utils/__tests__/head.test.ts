import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createMemoryHistory, createRouter } from 'vue-router'
import { applyHead, installHead } from '../head'
import i18n from '@/locale'

// Not mounted anywhere in this test file, so it never renders. A render
// function is used because the test build of Vue has no template compiler.
const page = { render: () => null }

const PUBLIC_HEAD = {
  title: 'home.meta.title',
  description: 'home.meta.description',
  canonicalPath: '/home/',
}

async function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/home', name: 'home', component: page, meta: { head: PUBLIC_HEAD } },
      {
        path: '/login',
        name: 'login',
        component: page,
        meta: { head: { ...PUBLIC_HEAD, canonicalPath: '/login/' } },
      },
      { path: '/dashboard', name: 'dashboard', component: page },
    ],
  })
}

function meta(attr: string, key: string) {
  return document.head.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content') ?? null
}

const canonical = () =>
  document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null

describe('applyHead', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
  })

  it('writes title, description and origin-based canonical, social tags', () => {
    applyHead({
      title: 'CrossLink | Enterprise AI Control Hub',
      description: 'A description',
      canonicalPath: '/home/',
    })
    expect(document.title).toBe('CrossLink | Enterprise AI Control Hub')
    expect(meta('name', 'description')).toBe('A description')
    expect(canonical()).toBe('http://localhost:3000/home/')
    expect(meta('property', 'og:url')).toBe('http://localhost:3000/home/')
    expect(meta('property', 'og:image')).toBe('http://localhost:3000/og-cover.jpg')
    expect(meta('name', 'robots')).toBe('index, follow')
  })

  it('reuses existing tags instead of duplicating them', () => {
    applyHead({ title: 'First', description: 'One', canonicalPath: '/home/' })
    applyHead({ title: 'Second', description: 'Two', canonicalPath: '/login/' })
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(canonical()).toBe('http://localhost:3000/login/')
  })

  it('marks pages without a canonical path as noindex and drops canonical and description', () => {
    applyHead({ title: 'First', description: 'One', canonicalPath: '/home/' })
    applyHead({ title: 'CrossLink', description: '' })
    expect(canonical()).toBeNull()
    expect(meta('property', 'og:url')).toBeNull()
    expect(meta('name', 'description')).toBeNull()
    expect(meta('name', 'robots')).toBe('noindex, follow')
  })
})

describe('installHead', () => {
  // Every install leaves a watcher on the shared i18n locale; without this,
  // tests would only pass thanks to the order in which the watchers fire.
  let uninstall: (() => void) | undefined
  afterEach(() => {
    uninstall?.()
    uninstall = undefined
  })

  beforeEach(async () => {
    document.head.innerHTML = ''
    i18n.global.locale.value = 'en-US'
  })

  it('follows the route meta and strips the query from the canonical', async () => {
    const router = await createTestRouter()
    uninstall = installHead(router)
    await router.push('/home?redirect=%2Fdashboard')
    await router.isReady()
    expect(document.title).toBe('CrossLink | Enterprise AI Control Hub')
    expect(canonical()).toBe('http://localhost:3000/home/')
  })

  it('noindexes routes without head meta', async () => {
    const router = await createTestRouter()
    uninstall = installHead(router)
    await router.push('/dashboard')
    await router.isReady()
    expect(meta('name', 'robots')).toBe('noindex, follow')
    expect(canonical()).toBeNull()
  })

  it('re-applies the tags in the new language when the locale changes', async () => {
    const router = await createTestRouter()
    uninstall = installHead(router)
    await router.push('/home')
    await router.isReady()
    i18n.global.locale.value = 'zh-CN'
    await Promise.resolve()
    expect(document.title).toBe('搭桥 CrossLink | 企业 AI 统一控制中枢')
    expect(canonical()).toBe('http://localhost:3000/home/')
    i18n.global.locale.value = 'en-US'
  })

  it('applies the target route, not the requested one, when a guard redirects', async () => {
    const router = await createTestRouter()
    router.beforeEach((to) =>
      to.name === 'dashboard' ? { name: 'home', query: { redirect: to.fullPath } } : true,
    )
    uninstall = installHead(router)
    await router.push('/dashboard')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('home')
    expect(canonical()).toBe('http://localhost:3000/home/')
    expect(meta('name', 'robots')).toBe('index, follow')
  })

  it('keeps the tags of the route that won when a navigation is cancelled', async () => {
    const router = await createTestRouter()
    let release!: () => void
    let entered!: () => void
    const gate = new Promise<void>((done) => {
      release = done
    })
    const guardEntered = new Promise<void>((done) => {
      entered = done
    })
    router.beforeEach((to) => {
      if (to.name !== 'dashboard') return true
      entered()
      return gate
    })
    uninstall = installHead(router)
    await router.push('/home')
    await router.isReady()
    const cancelled = router.push('/dashboard')
    // Wait for the guard to hang: a push that is superseded before its guard
    // runs is cancelled in an earlier phase, and the order of events differs.
    await guardEntered
    await router.push('/login')
    release()
    await cancelled
    expect(router.currentRoute.value.name).toBe('login')
    expect(canonical()).toBe('http://localhost:3000/login/')
    expect(meta('name', 'robots')).toBe('index, follow')
  })

  it('stops touching <head> once uninstalled', async () => {
    const router = await createTestRouter()
    uninstall = installHead(router)
    await router.push('/home')
    await router.isReady()
    const before = document.head.innerHTML
    uninstall()
    uninstall = undefined
    i18n.global.locale.value = 'zh-CN'
    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('login')
    expect(document.head.innerHTML).toBe(before)
  })
})

// index.html carries the tags for the SPA shell; applyHead must find and
// update them in place. If someone renames an attribute on either side without
// the other, the page ends up with two tags and crawlers pick one at random.
describe('applyHead against the real index.html', () => {
  const indexHtml = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8').replace(
    /\r\n/g,
    '\n',
  )
  const head = indexHtml.match(/<head>([\s\S]*?)<\/head>/)?.[1]
  if (!head) throw new Error('index.html has no <head>')

  const count = (selector: string) => document.head.querySelectorAll(selector).length

  // Tags index.html already carries and applyHead must update in place. Checked
  // before every applyHead: applyHead creates a missing tag without complaint,
  // so a renamed attribute in index.html would only ever show up as a second tag.
  const SHELL_TAGS = [
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:image"]',
    'meta[name="robots"]',
  ]

  beforeEach(() => {
    document.head.innerHTML = head
    for (const selector of SHELL_TAGS) expect(count(selector), selector).toBe(1)
  })

  it('flips the shell to index, follow', () => {
    expect(meta('name', 'robots')).toBe('noindex, follow')
    applyHead({
      title: 'CrossLink | Enterprise AI Control Hub',
      description: 'A description',
      canonicalPath: '/home/',
    })
    expect(meta('name', 'robots')).toBe('index, follow')
    expect(count('meta[name="robots"]')).toBe(1)
  })

  it('updates every managed tag in place instead of adding a second one', () => {
    applyHead({
      title: 'CrossLink | Enterprise AI Control Hub',
      description: 'A description',
      canonicalPath: '/home/',
    })
    for (const selector of [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[property="og:image"]',
      'link[rel="canonical"]',
      'meta[property="og:url"]',
      'meta[name="robots"]',
    ]) {
      expect(count(selector), selector).toBe(1)
    }
    expect(meta('property', 'og:image')).toBe('http://localhost:3000/og-cover.jpg')
    expect(canonical()).toBe('http://localhost:3000/home/')
    expect(meta('name', 'robots')).toBe('index, follow')
  })

  it('leaves the tags it does not manage alone', () => {
    const untouched = [
      'meta[property="og:type"]',
      'meta[name="twitter:card"]',
      'meta[property="og:image:width"]',
      'meta[property="og:image:height"]',
      'script[type="application/ld+json"]',
    ]
    const before = untouched.map((selector) => document.head.querySelector(selector)?.outerHTML)
    applyHead({
      title: 'CrossLink | Enterprise AI Control Hub',
      description: 'A description',
      canonicalPath: '/home/',
    })
    untouched.forEach((selector, i) => {
      expect(document.head.querySelector(selector)?.outerHTML, selector).toBe(before[i])
      expect(count(selector), selector).toBe(1)
    })
  })
})
