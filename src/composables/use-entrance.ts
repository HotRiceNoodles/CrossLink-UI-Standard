import { onMounted } from 'vue'
import type { Router } from 'vue-router'

/** Set by scripts/prerender.mjs on the `<body>` of a prerendered snapshot. */
const MARKER = 'data-prerendered'

/** The routes that have a prerendered snapshot and clear the marker themselves. */
const PUBLIC_ROUTES = new Set(['home', 'login'])

/**
 * Whether entrance animations should play. A prerendered snapshot already shows
 * the page, and Vue replaces that DOM on mount: replaying the entrance animation
 * there would blink content the visitor is already looking at.
 */
export function useEntrance() {
  const animate = !document.body.hasAttribute(MARKER)
  // Called by the page root and by children that animate (capability-cards.vue).
  // Every caller reads the marker during setup, i.e. before any onMounted runs,
  // so they all agree; the first mounted caller then clears the marker.
  onMounted(() => document.body.removeAttribute(MARKER))
  return { animate }
}

/**
 * Clears the marker when the router does NOT land on a public page. Those pages
 * clear it themselves in useEntrance(); any other landing — a signed-in user
 * opening the /login snapshot is redirected before that page mounts — would
 * leave it on for the rest of the session, with the entrance animation off.
 * Checked by route name after the initial navigation so it cannot race the
 * first render of a public page.
 */
export function clearPrerenderedMarkerAfterFirstNavigation(router: Router) {
  router
    .isReady()
    .then(() => {
      if (!PUBLIC_ROUTES.has(String(router.currentRoute.value.name))) {
        document.body.removeAttribute(MARKER)
      }
    })
    // The initial navigation already failed; whether the marker lingers is moot.
    .catch(() => {})
}
