import { describe, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

import HomeFaq from '../components/home-faq.vue'
import HomeQuickStart from '../components/home-quick-start.vue'

const ITEMS = ['what', 'providers', 'deploy', 'license', 'data', 'sdk']

describe('home FAQ', () => {
  it('renders six questions as real headings with a project link each', () => {
    const wrapper = shallowMount(HomeFaq)
    expect(wrapper.findAll('h3')).toHaveLength(6)
    // `t` is mocked to return the key, so the hrefs show which locale key
    // each "learn more" link is wired to, and in which order (locked by
    // brand-copy.test.ts).
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(ITEMS.map((key) => `home.faq.items.${key}.href`))
  })
})

describe('home quick start', () => {
  it('renders the three install commands as plain text', () => {
    const wrapper = shallowMount(HomeQuickStart)
    const code = wrapper.find('pre code').text()
    expect(code).toBe(
      'git clone https://github.com/HotRiceNoodles/CrossLink.git\ncd CrossLink\nbash scripts/install.sh',
    )
  })

  it('links to the quick start and the deployment guide', () => {
    const wrapper = shallowMount(HomeQuickStart)
    expect(wrapper.find('a[href="home.quickStart.quickStartUrl"]').exists()).toBe(true)
    expect(wrapper.find('a[href="home.quickStart.deploymentUrl"]').exists()).toBe(true)
  })
})
