import { watch } from 'vue'
import type { Router } from 'vue-router'
import i18n from '@/locale'

/** Root-relative on purpose: each deployment serves the app from its own domain. */
const OG_IMAGE = '/og-cover.jpg'
const BRAND = 'CrossLink'

export interface HeadSpec {
  /** Full `<title>` of the current page. */
  title: string
  /** Meta description; empty removes the tag. */
  description: string
  /** Origin-independent canonical path, e.g. `/home/`. Absent means noindex. */
  canonicalPath?: string
}

type MetaAttr = 'name' | 'property'

function setMeta(attr: MetaAttr, key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!content) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!href) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/** Upserts every tag the app manages; tags it no longer has a value for are removed. */
export function applyHead(spec: HeadSpec): void {
  const origin = window.location.origin
  const image = `${origin}${OG_IMAGE}`
  document.title = spec.title
  setMeta('name', 'description', spec.description)
  setMeta('property', 'og:title', spec.title)
  setMeta('property', 'og:description', spec.description)
  setMeta('name', 'twitter:title', spec.title)
  setMeta('name', 'twitter:description', spec.description)
  setMeta('property', 'og:image', image)
  setMeta('name', 'twitter:image', image)
  if (spec.canonicalPath) {
    setLink('canonical', `${origin}${spec.canonicalPath}`)
    setMeta('property', 'og:url', `${origin}${spec.canonicalPath}`)
    setMeta('name', 'robots', 'index, follow')
  } else {
    setLink('canonical', '')
    setMeta('property', 'og:url', '')
    setMeta('name', 'robots', 'noindex, follow')
  }
}

function applyRouteHead(router: Router): void {
  const head = router.currentRoute.value.meta.head
  if (!head) {
    applyHead({ title: BRAND, description: '' })
    return
  }
  applyHead({
    title: i18n.global.t(head.title),
    description: i18n.global.t(head.description),
    canonicalPath: head.canonicalPath,
  })
}

/**
 * Keeps `<head>` in sync with the current route and locale.
 * Static, origin-independent facts live in index.html; everything here depends
 * on the route or on the deployment's domain.
 *
 * @returns Unsubscribe: stops the locale watcher and removes the router hook.
 */
export function installHead(router: Router): () => void {
  let disposed = false
  const removeAfterEach = router.afterEach(() => applyRouteHead(router))
  const stopLocaleWatch = watch(i18n.global.locale, () => applyRouteHead(router))
  // This one cannot be unsubscribed from, so it checks the flag instead. The
  // two hooks above are stopped by their own teardown, which is what the
  // cleanup test relies on.
  void router
    .isReady()
    .then(() => {
      if (!disposed) applyRouteHead(router)
    })
    // The initial navigation's outcome is reported by the router itself; a
    // rejected `isReady` must not surface as an unhandled rejection here.
    .catch(() => {})
  return () => {
    disposed = true
    stopLocaleWatch()
    removeAfterEach()
  }
}
