import type {
  RouteRecordMultipleViewsWithChildren,
  RouteRecordRaw,
  RouteRecordRedirect,
  RouteRecordRedirectOption,
  RouteRecordSingleViewWithChildren,
} from 'vue-router'
import { DEFAULT_LAYOUT } from './base'

/** 路由模块文件的形状：每个 modules/*.ts、global/*.ts 都是 `export default route`。 */
interface RouteModule {
  default: RouteRecordRaw
}

const orgModules = import.meta.glob<RouteModule>('./modules/*.ts', { eager: true })
const globalModules = import.meta.glob<RouteModule>('./global/*.ts', { eager: true })

function buildChildren(modules: Record<string, RouteModule>): RouteRecordRaw[] {
  const children: RouteRecordRaw[] = []
  Object.values(modules).forEach((module) => {
    children.push(module.default)
  })
  children.sort((a, b) => {
    const orderA = (a.meta as { order?: number })?.order ?? 999
    const orderB = (b.meta as { order?: number })?.order ?? 999
    return orderA - orderB
  })
  return children
}

/**
 * Recursively prefix all route names in a route config.
 * Used to avoid Vue Router name conflicts between default and org routes.
 *
 * RouteRecordRaw 是可辨识联合（有/无 children、是否 redirect 记录互斥），所以按三种形状
 * 分别返回，不再往结果里硬写 `redirect: undefined` / `children: undefined`。
 * vue-router 会把缺失的 children 归一成 []，所以少写这个键行为不变。
 */
type RouteWithChildren = RouteRecordSingleViewWithChildren | RouteRecordMultipleViewsWithChildren

function hasChildren(route: RouteRecordRaw): route is RouteWithChildren {
  return Array.isArray(route.children)
}

function isRedirectRecord(route: RouteRecordRaw): route is RouteRecordRedirect {
  return route.redirect !== undefined
}

function prefixRedirect(
  redirect: RouteRecordRedirectOption,
  prefix: string,
): RouteRecordRedirectOption {
  if (redirect && typeof redirect === 'object' && 'name' in redirect && redirect.name) {
    return { ...redirect, name: `${prefix}${String(redirect.name)}` }
  }
  return redirect
}

function prefixRouteNames(route: RouteRecordRaw, prefix: string): RouteRecordRaw {
  const name = route.name ? `${prefix}${String(route.name)}` : route.name
  if (hasChildren(route)) {
    // Only routes that redirect get the key; writing `redirect: undefined`
    // would contradict the discriminated union's `redirect?: never`.
    const redirect =
      route.redirect === undefined ? {} : { redirect: prefixRedirect(route.redirect, prefix) }
    return {
      ...route,
      name,
      ...redirect,
      children: route.children.map((child) => prefixRouteNames(child, prefix)),
    }
  }
  if (isRedirectRecord(route)) {
    return { ...route, name, redirect: prefixRedirect(route.redirect, prefix) }
  }
  return { ...route, name }
}

/**
 * Clone module routes with prefixed names for org-scoped routes.
 */
function buildOrgChildren(modules: Record<string, RouteModule>): RouteRecordRaw[] {
  const children: RouteRecordRaw[] = []
  Object.values(modules).forEach((module) => {
    children.push(prefixRouteNames(module.default, 'org-'))
  })
  children.sort((a, b) => {
    const orderA = (a.meta as { order?: number })?.order ?? 999
    const orderB = (b.meta as { order?: number })?.order ?? 999
    return orderA - orderB
  })
  return children
}

// Default route — serves all tiers:
//   - Community/Pro: feature modules (dashboard, provider, model, key, ops, settings)
//   - Enterprise admin: admin modules (overview, organizations)
//   - Feature modules with requiresPlatformAdmin meta are filtered by guards & menu
const defaultRoute: RouteRecordRaw = {
  path: '/',
  name: 'default',
  component: DEFAULT_LAYOUT,
  meta: { requiresAuth: true },
  children: [...buildChildren(orgModules), ...buildChildren(globalModules)],
}

// Org-scoped route — enterprise edition only
// Children have org- prefixed names to avoid conflicts with default route
const orgRoute: RouteRecordRaw = {
  path: '/org/:orgId',
  name: 'orgRoot',
  component: DEFAULT_LAYOUT,
  meta: { requiresAuth: true, requiresOrg: true, requiredTier: 'enterprise' },
  children: buildOrgChildren(orgModules),
}

export default [defaultRoute, orgRoute]
