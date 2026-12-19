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
})
