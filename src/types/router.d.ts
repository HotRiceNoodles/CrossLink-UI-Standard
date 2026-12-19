import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    menuKey?: string
    icon?: string
    order?: number
    isMenuGroup?: boolean
    requiredTier?: string | string[]
    requiresOrg?: boolean
    requiresPlatformAdmin?: boolean
    requiredPermission?: string
    hideInMenu?: boolean
    /** Public pages: i18n keys for <head>. Routes without it are noindex. */
    head?: {
      title: string
      description: string
      /** Canonical path with a trailing slash, matching what nginx serves. */
      canonicalPath?: string
    }
  }
}
