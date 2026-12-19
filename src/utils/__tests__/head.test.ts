import { beforeEach, describe, expect, it } from 'vitest'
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
        meta: { ...PUBLIC_HEAD, canonicalPath: '/login/' },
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
  beforeEach(async () => {
    document.head.innerHTML = ''
    i18n.global.locale.value = 'en-US'
  })

  it('follows the route meta and strips the query from the canonical', async () => {
    const router = await createTestRouter()
    installHead(router)
    await router.push('/home?redirect=%2Fdashboard')
    await router.isReady()
    expect(document.title).toBe('CrossLink | Enterprise AI Control Hub')
    expect(canonical()).toBe('http://localhost:3000/home/')
  })

  it('noindexes routes without head meta', async () => {
    const router = await createTestRouter()
    installHead(router)
    await router.push('/dashboard')
    await router.isReady()
    expect(meta('name', 'robots')).toBe('noindex, follow')
    expect(canonical()).toBeNull()
  })

  it('re-applies the tags in the new language when the locale changes', async () => {
    const router = await createTestRouter()
    installHead(router)
    await router.push('/home')
    await router.isReady()
    i18n.global.locale.value = 'zh-CN'
    await Promise.resolve()
    expect(document.title).toBe('搭桥 CrossLink | 企业 AI 统一控制中枢')
    expect(canonical()).toBe('http://localhost:3000/home/')
    i18n.global.locale.value = 'en-US'
  })
})
