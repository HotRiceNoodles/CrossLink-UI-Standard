import { createI18n } from 'vue-i18n'
import zhCN from '../zh-CN'
import enUS from '../en-US'
import arEG from '../ar-EG'
import koKR from '../ko-KR'
import jaJP from '../ja-JP'
import deDE from '../de-DE'
import frFR from '../fr-FR'
import { permissionCatalog } from '@/views/auth/roles/components/permission-catalog'

/**
 * Pins the auth.permissions.* locale keys to the backend RBAC action catalog
 * (llmGateway internal/license/tier_actions.go — identical to model.ValidActions
 * in internal/model/role.go). A user's effective permissions are what the
 * Access-Token page offers as scopes, so every action needs a label here or it
 * renders as the raw identifier (cf. key:import / guard:event_view).
 *
 * When the backend adds an action: add it to the tier list below AND to
 * auth.permissions in all seven locale files.
 */

// Community tier — base set.
const COMMUNITY = [
  'provider:list',
  'provider:create',
  'provider:update',
  'provider:delete',
  'provider:test',
  'model:list',
  'model:create',
  'model:update',
  'model:delete',
  'key:list',
  'key:create',
  'key:update',
  'key:delete',
  'key:regenerate',
  'key:import',
  'usage:list',
  'usage:detail',
  'usage:stats',
  'routing:stats',
  'system:password',
  'system:view',
  'system:update',
  'license:view',
  'license:manage',
  'mcp:list',
  'mcp:view',
  'mcp:create',
  'mcp:update',
  'mcp:delete',
  'mcp:permission',
  'mcp:logs',
  'mcp:stats',
  'template:list',
  'template:create',
  'template:update',
  'template:delete',
  'guard:token_manage',
  'guard:event_view',
  'budget:read',
  'health:read',
  'pat:manage',
  'playground:use',
]

// Pro tier — extras on top of Community.
const PRO_EXTRA = [
  'debug:list',
  'debug:clear',
  'key:rotate',
  'key:hashes',
  'usage:export',
  'pricing:manage',
  'billing:profit',
  'billing:statement',
  'billing:reconcile',
  'capability:list',
  'capability:create',
  'capability:update',
  'capability:delete',
  'routing_rule:list',
  'routing_rule:manage',
  'compute_pool:list',
  'compute_pool:manage',
  'routing_classifier:list',
  'routing_classifier:manage',
  'guardrail_alert:list',
  'guardrail_alert:create',
  'guardrail_alert:update',
  'guardrail_alert:delete',
  'guardrail_alert:logs',
  'guardrail:list',
  'guardrail:create',
  'guardrail:update',
  'guardrail:delete',
  'guardrail:test',
  'error_rule:list',
  'error_rule:create',
  'error_rule:update',
  'error_rule:delete',
  'secret:test',
  'secret:manage',
  'agent_shield:view',
  'agent_shield:manage',
  'fingerprint:list',
  'fingerprint:view',
  'fingerprint:manage',
  'datalens:view',
  'datalens:create',
  'datalens:update',
  'datalens:delete',
  'datalens:export',
  'datalens:schedule',
  'datalens:manage_aggregation',
  'audit:list',
  'audit:export',
  'compliance:policy',
  'compliance:check',
  'compliance:logs',
  'compliance:review',
  'toolset:list',
  'toolset_alert:list',
  'toolset_alert:create',
  'toolset_alert:update',
  'toolset_alert:delete',
  'rag:view',
  'rag:manage',
  'behavior:view',
  'behavior:manage',
  'guardrail:arbitrate',
  'guardrail:tuning_confirm',
]

// Enterprise tier — extras on top of Pro.
const ENTERPRISE_EXTRA = [
  'team:list',
  'team:create',
  'team:update',
  'team:delete',
  'team:manage_members',
  'user:list',
  'user:create',
  'user:update',
  'user:delete',
  'budget:manage',
  'insight:manage',
  'provider_guard_alert:list',
  'provider_guard_alert:create',
  'provider_guard_alert:update',
  'provider_guard_alert:delete',
  'org:list',
  'org:create',
  'org:update',
  'org:delete',
  'org:manage_members',
  'org:view_billing',
  'org:manage_billing',
  'role:list',
  'role:create',
  'role:update',
  'role:delete',
  'project:list',
  'project:create',
  'project:update',
  'project:delete',
  'application:list',
  'application:create',
  'application:update',
  'application:delete',
  'cost_center:list',
  'cost_center:create',
  'cost_center:update',
  'cost_center:delete',
  'key_request:create',
  'key_request:review',
]

const ACTIONS = [...COMMUNITY, ...PRO_EXTRA, ...ENTERPRISE_EXTRA]

const LOCALES: [string, unknown][] = [
  ['zh-CN', zhCN],
  ['en-US', enUS],
  ['ar-EG', arEG],
  ['ko-KR', koKR],
  ['ja-JP', jaJP],
  ['de-DE', deDE],
  ['fr-FR', frFR],
]

function permissionsOf(locale: unknown): Record<string, unknown> {
  const node = (locale as { auth?: { permissions?: Record<string, unknown> } })?.auth?.permissions
  return node ?? {}
}

describe('auth.permissions locale coverage (mirrors backend tier_actions.go)', () => {
  it('tier lists have no duplicates', () => {
    expect(new Set(ACTIONS).size).toBe(ACTIONS.length)
  })

  for (const [name, locale] of LOCALES) {
    const table = permissionsOf(locale)

    it(`${name} labels every backend action`, () => {
      const missing = ACTIONS.filter((a) => typeof table[a] !== 'string' || !table[a])
      expect(missing).toEqual([])
    })

    it(`${name} labels every action domain (PAT scope group headers)`, () => {
      const domains = new Set(ACTIONS.map((a) => a.split(':')[0]))
      // A domain whose actions all sit in permissionCatalog gets its header from
      // the catalog group instead, so it has no key of its own.
      const catalogDomains = new Set(
        permissionCatalog.flatMap((g) => g.actions).map((a) => a.split(':')[0]),
      )
      const own = [...domains].filter((d) => !catalogDomains.has(d))
      const missing = own.filter((d) => typeof table[d] !== 'string' || !table[d])
      expect(missing).toEqual([])
    })
  }

  it('en-US carries no action key beyond the backend catalog (stale pin)', () => {
    const pinned = new Set(ACTIONS)
    const extra = Object.keys(permissionsOf(enUS)).filter((k) => k.includes(':') && !pinned.has(k))
    expect(extra).toEqual([])
  })

  it('permissionCatalog only references backend actions', () => {
    const pinned = new Set(ACTIONS)
    const unknown = permissionCatalog.flatMap((g) => g.actions).filter((a) => !pinned.has(a))
    expect(unknown).toEqual([])
  })

  // Data presence is not enough: the PAT page resolves `auth.permissions.<action>`
  // through vue-i18n's path parser, and action names contain ':'. Run every key
  // through a real instance configured like src/locale/index.ts.
  for (const [name, locale] of LOCALES) {
    it(`${name} resolves every action through vue-i18n at runtime`, () => {
      const i18n = createI18n({
        legacy: false,
        locale: name,
        fallbackLocale: 'en-US',
        messages: { [name]: locale },
      })
      const t = i18n.global.t as (key: string) => string
      const te = i18n.global.te as (key: string, loc?: string) => boolean
      const table = permissionsOf(locale)

      // Sanity: an unknown action must fall through to the raw key, so the
      // assertions below can actually fail.
      expect(te('auth.permissions.nope:nope', name)).toBe(false)
      expect(t('auth.permissions.nope:nope')).toBe('auth.permissions.nope:nope')

      const unresolved = ACTIONS.filter(
        (a) => !te(`auth.permissions.${a}`, name) || t(`auth.permissions.${a}`) !== table[a],
      )
      expect(unresolved).toEqual([])
    })
  }
})
