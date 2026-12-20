import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ArcoVue, { Table } from '@arco-design/web-vue'
import i18n from '@/locale'
import { roleApi } from '@/api/rbac'
import RolesIndex from '../index.vue'

vi.mock('@/api/rbac', () => ({
  roleApi: {
    list: vi.fn(async () => ({ data: [] })),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  Modal: { warning: vi.fn(), confirm: vi.fn() },
}))

/** Setup state of a <script setup> component; VTU keeps it on the internal instance. */
const setupState = (wrapper: {
  vm: { $: unknown }
}): { pagination: { current: number; pageSize: number } } =>
  (wrapper.vm.$ as unknown as { setupState: { pagination: { current: number; pageSize: number } } })
    .setupState

const role = (n: number) => ({
  id: n,
  name: `role-${n}`,
  display_name: `Role ${n}`,
  permissions: [],
  user_count: 0,
})

describe('roles page pagination', () => {
  beforeEach(() => {
    vi.mocked(roleApi.list).mockResolvedValue({
      data: Array.from({ length: 45 }, (_, i) => role(i + 1)),
    } as never)
  })

  async function mountPage() {
    const wrapper = mount(RolesIndex, {
      global: { plugins: [ArcoVue, i18n, createPinia()] },
    })
    await flushPromises()
    const table = wrapper.findComponent(Table)
    const pagination = () => setupState(wrapper).pagination
    return { table, pagination }
  }

  it('hands the table working page-change handlers', async () => {
    const { table, pagination } = await mountPage()
    expect(typeof table.vm.$.vnode.props?.onPageChange).toBe('function')
    expect(typeof table.vm.$.vnode.props?.onPageSizeChange).toBe('function')

    table.vm.$emit('pageChange', 2)
    expect(pagination().current).toBe(2)

    table.vm.$emit('pageSizeChange', 50)
    expect(pagination().pageSize).toBe(50)
    expect(pagination().current).toBe(1)
  })
})
