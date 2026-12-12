import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import KpiCard from '../kpi-card.vue'

function mountCard(props: Record<string, unknown> = {}) {
  return mount(KpiCard, {
    props: { value: 100, label: 'Requests', ...props },
    global: { plugins: [i18n, ArcoVue] },
  })
}

// deltaTone/invertTrend 真值表：组件里唯一的业务逻辑（size lg 才渲染 delta chip，用默认值即可）
describe('delta chip tone (invertTrend truth table)', () => {
  it.each([
    ['d>0', { delta: 12.4 }, 'delta-good'],
    ['d<0', { delta: -3.2 }, 'delta-bad'],
    ['d=0', { delta: 0 }, 'delta-neutral'],
    ['d>0 + invertTrend', { delta: 12.4, invertTrend: true }, 'delta-bad'],
    ['d<0 + invertTrend', { delta: -3.2, invertTrend: true }, 'delta-good'],
    ['d=0 + invertTrend', { delta: 0, invertTrend: true }, 'delta-neutral'],
  ])('%s → %s', (_name, props, expected) => {
    const chip = mountCard(props).find('.delta-chip')
    expect(chip.exists()).toBe(true)
    expect(chip.classes()).toContain(expected)
  })

  it('不传 delta 时不渲染 chip', () => {
    expect(mountCard().find('.delta-chip').exists()).toBe(false)
  })
})

describe('tone → 卡片 class', () => {
  it('tone="warning" 渲染 tone-warning', () => {
    expect(mountCard({ tone: 'warning' }).classes()).toContain('tone-warning')
  })

  it('accent=true 渲染 kpi-accent 左侧色条类', () => {
    expect(mountCard({ accent: true, tone: 'critical' }).classes()).toContain('kpi-accent')
  })
})

describe('bare 模式', () => {
  it('无 a-card 壳（无 .arco-card 类）但仍渲染数值', () => {
    const wrapper = mountCard({ bare: true })
    expect(wrapper.classes()).not.toContain('arco-card')
    expect(wrapper.classes()).toContain('kpi-card-bare')
    expect(wrapper.find('.kpi-body').exists()).toBe(true)
  })

  it('默认仍渲染 a-card 壳', () => {
    expect(mountCard().classes()).toContain('arco-card')
  })
})
