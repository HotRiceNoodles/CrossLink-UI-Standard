import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import { providerApi } from '@/api/provider'
import type { Provider } from '@/types'
import AccountFormModal from '../account-form-modal.vue'

vi.mock('@/api/provider', () => ({
  providerApi: {
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
  },
}))

vi.mock('@arco-design/web-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arco-design/web-vue')>()),
  Message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

/** Setup state of a <script setup> component; VTU keeps it on the internal instance. */
const setupState = (wrapper: { vm: { $: unknown } }): FormState =>
  (wrapper.vm.$ as unknown as { setupState: FormState }).setupState

const provider = { id: 7, name: 'anthropic-main' } as unknown as Provider

type FormState = {
  form: { name: string; api_key?: string }
  savingLocal: boolean
  save: () => Promise<void>
}

describe('account form modal · save', () => {
  beforeEach(() => {
    vi.mocked(providerApi.createAccount).mockReset()
    vi.mocked(providerApi.updateAccount).mockReset()
  })

  async function mountModal() {
    const wrapper = mount(AccountFormModal, {
      props: { visible: true, provider, editing: null, presets: [] },
      global: { plugins: [ArcoVue, i18n] },
    })
    await flushPromises()
    const state = setupState(wrapper)
    state.form.name = 'acct-a'
    state.form.api_key = 'sk-1'
    return { wrapper, state }
  }

  it('creates the account and shows the loading state while saving', async () => {
    let release!: (value: unknown) => void
    vi.mocked(providerApi.createAccount).mockImplementation(
      () => new Promise((resolve) => (release = resolve)) as never,
    )
    const { state } = await mountModal()

    const saving = state.save()
    await flushPromises()
    expect(state.savingLocal).toBe(true)
    expect(providerApi.createAccount).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ name: 'acct-a', api_key: 'sk-1' }),
    )

    release({})
    await saving
    expect(state.savingLocal).toBe(false)
  })

  it('tells the parent that the account was saved', async () => {
    vi.mocked(providerApi.createAccount).mockResolvedValue({} as never)
    const { wrapper, state } = await mountModal()

    await state.save()

    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('updates an existing account instead of creating one', async () => {
    vi.mocked(providerApi.updateAccount).mockResolvedValue({} as never)
    const editing = { id: 42, name: 'old' } as never
    const wrapper = mount(AccountFormModal, {
      props: { visible: true, provider, editing, presets: [] },
      global: { plugins: [ArcoVue, i18n] },
    })
    await flushPromises()
    const state = setupState(wrapper)
    state.form.name = 'renamed'

    await state.save()
    expect(providerApi.updateAccount).toHaveBeenCalledWith(
      7,
      42,
      expect.objectContaining({ name: 'renamed' }),
    )
    expect(providerApi.createAccount).not.toHaveBeenCalled()
  })
})
