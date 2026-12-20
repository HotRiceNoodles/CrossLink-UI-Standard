import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { shallowMount } from '@vue/test-utils'
import HomeIndex from '../index.vue'

const push = vi.fn()
const resolve = vi.fn(() => ({ href: '/login' }))
const query: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRouter: () => ({ push, resolve }),
  useRoute: () => ({ query }),
}))

// Partial mock: home-header.vue imports @/locale, which calls createI18n at
// module load, so the rest of vue-i18n has to stay real.
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))

// The test doesn't install Arco. Render a-button the way Arco does when it has
// an href: as a real anchor that forwards the click event. A render function is
// used because the test build of Vue has no template compiler.
const AButton = defineComponent({
  props: {
    href: { type: String, default: undefined },
    target: { type: String, default: undefined },
    rel: { type: String, default: undefined },
  },
  emits: ['click'],
  setup(props, { slots, emit }) {
    return () =>
      h(
        'a',
        {
          href: props.href,
          target: props.target,
          rel: props.rel,
          onClick: (event: MouseEvent) => emit('click', event),
        },
        slots.default?.(),
      )
  },
})

const mountHome = () => shallowMount(HomeIndex, { global: { stubs: { AButton } } })

describe('home page calls to action', () => {
  beforeEach(() => {
    push.mockClear()
    resolve.mockClear()
    delete query.redirect
    delete document.body.dataset.prerendered
  })

  it('links to the login page and navigates in-app on click', async () => {
    const wrapper = mountHome()
    const login = wrapper.find('a[href="/login/"]')
    expect(login.exists()).toBe(true)
    await login.trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'login', query: undefined })
  })

  it('carries the redirect query into both the link and the in-app navigation', async () => {
    query.redirect = '/org/1/keys'
    const wrapper = mountHome()
    await wrapper.find('a[href="/login/"]').trigger('click')
    const location = { name: 'login', query: { redirect: '/org/1/keys' } }
    expect(resolve).toHaveBeenCalledWith(location)
    expect(push).toHaveBeenCalledWith(location)
  })

  // Same rules as vue-router's RouterLink: anything that is not a plain left
  // click belongs to the browser (new tab, new window, context menu...).
  it.each(['ctrlKey', 'shiftKey', 'metaKey', 'altKey'])(
    'leaves a %s click to the browser',
    async (modifier) => {
      const wrapper = mountHome()
      const login = wrapper.find('a[href="/login/"]')
      // Registered after the component's own listener, so it sees the final state.
      let event: MouseEvent | undefined
      login.element.addEventListener('click', (e) => {
        event = e as MouseEvent
      })
      await login.trigger('click', { [modifier]: true })
      expect(event?.defaultPrevented).toBe(false)
      expect(push).not.toHaveBeenCalled()
    },
  )

  it('leaves a non-primary button click to the browser', async () => {
    const wrapper = mountHome()
    const login = wrapper.find('a[href="/login/"]')
    let event: MouseEvent | undefined
    login.element.addEventListener('click', (e) => {
      event = e as MouseEvent
    })
    await login.trigger('click', { button: 1 })
    expect(event?.defaultPrevented).toBe(false)
    expect(push).not.toHaveBeenCalled()
  })

  it('links to the project repository', () => {
    const wrapper = mountHome()
    expect(wrapper.find('a[href="https://github.com/HotRiceNoodles/CrossLink"]').exists()).toBe(
      true,
    )
  })
})
