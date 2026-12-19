/* eslint-disable vue/one-component-per-file -- the parent/child case needs two test components */
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { useEntrance } from '../use-entrance'

function setupEntrance() {
  let result: ReturnType<typeof useEntrance> | undefined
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
    const Child = defineComponent({
      setup() {
        seen.push(useEntrance().animate)
        return () => h('span')
      },
    })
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
