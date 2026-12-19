import { onMounted } from 'vue'

/** Set by scripts/prerender.mjs on the `<body>` of a prerendered snapshot. */
const MARKER = 'data-prerendered'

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
