import { describe, expect, it } from 'vitest'
import type { APIKey, KeyUsageSummary } from '@/types'
import type { ReadinessCheck } from '@/types/readiness'
import { collectBudgetAttentions, collectReadinessAttentions } from '../attention'

function key(overrides: Partial<APIKey> = {}): APIKey {
  return {
    id: 1,
    name: 'key-a',
    key_prefix: 'sk-x',
    status: 1,
    allowed_models: [],
    allowed_routes: [],
    tpm_limit: 0,
    rpm_limit: 0,
    max_budget: 100,
    budget_period: 'month',
    max_calls: 0,
    call_period: 'month',
    expires_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    last_used_at: null,
    created_by: 'admin',
    created_by_id: 1,
    team_id: null,
    ...overrides,
  }
}

function usage(overrides: Partial<KeyUsageSummary> = {}): KeyUsageSummary {
  return {
    api_key_id: 1,
    day_requests: 0,
    day_cost: 0,
    week_requests: 0,
    week_cost: 0,
    month_requests: 0,
    month_cost: 0,
    ...overrides,
  }
}

function check(overrides: Partial<ReadinessCheck> = {}): ReadinessCheck {
  return {
    id: 'check-a',
    severity: 'info',
    title_key: 'doctor.check.a.title',
    detail_key: 'doctor.check.a.detail',
    ...overrides,
  }
}

describe('collectBudgetAttentions', () => {
  it("matches month_cost when budget_period is 'month'", () => {
    const result = collectBudgetAttentions(
      [key({ id: 1, budget_period: 'month', max_budget: 10 })],
      [usage({ api_key_id: 1, month_cost: 9 })],
    )
    expect(result).toEqual([
      { keyId: 1, keyName: 'key-a', period: 'month', usage: 9, budget: 10, ratio: 0.9 },
    ])
  })

  it('matches day_cost / week_cost for the respective periods', () => {
    const day = collectBudgetAttentions(
      [key({ id: 1, budget_period: 'day', max_budget: 10 })],
      [usage({ api_key_id: 1, day_cost: 10 })],
    )
    const week = collectBudgetAttentions(
      [key({ id: 2, budget_period: 'week', max_budget: 10 })],
      [usage({ api_key_id: 2, week_cost: 10 })],
    )
    expect(day[0].usage).toBe(10)
    expect(day[0].period).toBe('day')
    expect(week[0].usage).toBe(10)
    expect(week[0].period).toBe('week')
  })

  it('excludes a key at ratio 0.79 and includes one at exactly 0.8', () => {
    const result = collectBudgetAttentions(
      [
        key({ id: 1, name: 'under', max_budget: 100 }),
        key({ id: 2, name: 'at-threshold', max_budget: 100 }),
      ],
      [usage({ api_key_id: 1, month_cost: 79 }), usage({ api_key_id: 2, month_cost: 80 })],
    )
    expect(result.map((a) => a.keyName)).toEqual(['at-threshold'])
    expect(result[0].ratio).toBe(0.8)
  })

  it('skips keys with max_budget null or 0', () => {
    const result = collectBudgetAttentions(
      [key({ id: 1, max_budget: null }), key({ id: 2, max_budget: 0 })],
      [usage({ api_key_id: 1, month_cost: 500 }), usage({ api_key_id: 2, month_cost: 500 })],
    )
    expect(result).toEqual([])
  })

  it('skips keys without a matching usage row (no traffic)', () => {
    const result = collectBudgetAttentions([key({ id: 1 })], [usage({ api_key_id: 42 })])
    expect(result).toEqual([])
  })

  it('skips keys whose budget_period is not day/week/month', () => {
    const result = collectBudgetAttentions(
      [key({ id: 1, budget_period: 'quarter', max_budget: 10 })],
      [usage({ api_key_id: 1, month_cost: 9 })],
    )
    expect(result).toEqual([])
  })

  it('skips keys whose budget_period collides with an Object prototype key', () => {
    const result = collectBudgetAttentions(
      [key({ id: 1, budget_period: 'constructor', max_budget: 10 })],
      [usage({ api_key_id: 1, month_cost: 9 })],
    )
    expect(result).toEqual([])
  })

  it('sorts by ratio descending and keeps ratios above 1 unclamped', () => {
    const result = collectBudgetAttentions(
      [key({ id: 1, name: 'high' }), key({ id: 2, name: 'over' }), key({ id: 3, name: 'low' })],
      [
        usage({ api_key_id: 1, month_cost: 90 }), // 0.9
        usage({ api_key_id: 2, month_cost: 150 }), // 1.5
        usage({ api_key_id: 3, month_cost: 80 }), // 0.8
      ],
    )
    expect(result.map((a) => a.keyName)).toEqual(['over', 'high', 'low'])
    expect(result[0].ratio).toBe(1.5)
  })

  it('returns an empty array for empty inputs', () => {
    expect(collectBudgetAttentions([], [])).toEqual([])
  })
})

describe('collectReadinessAttentions', () => {
  it('filters out ok and info checks, keeping danger and warn', () => {
    const result = collectReadinessAttentions([
      check({ id: 'ok-1', severity: 'ok' }),
      check({ id: 'info-1', severity: 'info' }),
      check({ id: 'warn-1', severity: 'warn' }),
      check({ id: 'danger-1', severity: 'danger' }),
    ])
    expect(result.map((c) => c.id)).toEqual(['danger-1', 'warn-1'])
  })

  it('orders danger before warn, preserving input order within each severity', () => {
    const result = collectReadinessAttentions([
      check({ id: 'warn-1', severity: 'warn' }),
      check({ id: 'danger-2', severity: 'danger' }),
      check({ id: 'warn-2', severity: 'warn' }),
      check({ id: 'danger-1', severity: 'danger' }),
    ])
    expect(result.map((c) => c.id)).toEqual(['danger-2', 'danger-1', 'warn-1', 'warn-2'])
  })

  it('returns an empty array when nothing needs attention', () => {
    expect(
      collectReadinessAttentions([check({ severity: 'ok' }), check({ severity: 'info' })]),
    ).toEqual([])
    expect(collectReadinessAttentions([])).toEqual([])
  })
})
