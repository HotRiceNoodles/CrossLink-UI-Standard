import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mount } from '@vue/test-utils'
import { clearPrerenderedMarkerAfterFirstNavigation, useEntrance } from '../use-entrance'

function setupEntrance() {
  let result: ReturnType<typeof useEntrance> | undefined
  // eslint-disable-next-line vue/one-component-per-file -- the rule flags every component once a file has two; this one is the single-call case
  const Comp = defineComponent({
    setup() {
      result = useEntrance()
      return () => h('div')
    },
  })
  mount(Comp)
  return result!
}

describe('useEntrance', () => {
  it('animates on a normal load', () => {
    delete document.body.dataset.prerendered
    expect(setupEntrance().animate).toBe(true)
  })

  it('does not animate when the page came from a prerendered snapshot', () => {
    document.body.setAttribute('data-prerendered', '')
    expect(setupEntrance().animate).toBe(false)
    expect(document.body.hasAttribute('data-prerendered')).toBe(false)
  })

  it('lets a parent and the child it renders agree on the marker', () => {
    document.body.setAttribute('data-prerendered', '')
    // The home page calls useEntrance in its root and again inside
    // capability-cards.vue. Both must read the marker before either clears it.
    const seen: boolean[] = []
    // eslint-disable-next-line vue/one-component-per-file -- the parent/child case needs a child component here
    const Child = defineComponent({
      setup() {
        seen.push(useEntrance().animate)
        return () => h('span')
      },
    })
    // eslint-disable-next-line vue/one-component-per-file -- and a parent that renders it
    const Parent = defineComponent({
      setup() {
        seen.push(useEntrance().animate)
        return () => h(Child)
      },
    })
    mount(Parent)
    expect(seen).toEqual([false, false])
    expect(document.body.hasAttribute('data-prerendered')).toBe(false)
  })
})

/** A real router whose first navigation lands on `path`; nothing is rendered. */
function setupFirstNavigation(path: string) {
  const empty = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/home', name: 'home', component: empty },
      { path: '/login', name: 'login', component: empty },
      { path: '/dashboard', name: 'dashboard', component: empty },
    ],
  })
  router.push(path)
  clearPrerenderedMarkerAfterFirstNavigation(router)
  return router
}

describe('clearPrerenderedMarkerAfterFirstNavigation', () => {
  // The public pages clear the marker themselves in useEntrance(); removing it
  // here would make their entrance animation replay over the snapshot.
  it.each(['home', 'login'])(
    'keeps the marker when the first navigation lands on %s',
    async (name) => {
      document.body.setAttribute('data-prerendered', '')
      const router = setupFirstNavigation(`/${name}`)
      await router.isReady()
      expect(document.body.hasAttribute('data-prerendered')).toBe(true)
    },
  )

  it('removes the marker when the first navigation lands elsewhere', async () => {
    document.body.setAttribute('data-prerendered', '')
    const router = setupFirstNavigation('/dashboard')
    await router.isReady()
    expect(document.body.hasAttribute('data-prerendered')).toBe(false)
  })
})
