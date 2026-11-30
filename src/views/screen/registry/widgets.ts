import type { Component } from 'vue'
import KpiStrip from '../components/kpi-strip.vue'
import TrafficNetwork from '../components/traffic-network.vue'
import ModelPanel from '../components/model-panel.vue'
import EventsPanel from '../components/events-panel.vue'
import TrendPanel from '../components/trend-panel.vue'
import ProviderPanel from '../components/provider-panel.vue'
import TeamPanel from '../components/team-panel.vue'

/**
 * Widget 注册表 —— 总览视角的网格布局声明。
 * 新视角 = 新增一份 entries;新 widget = 注册表加条目 + components/ 加组件,
 * 壳层(index.vue)只按 entries 渲染,不感知具体业务。
 *
 * area 对应 index.vue 网格的 grid-template-areas。
 */
export interface WidgetEntry {
  key: string
  component: Component
  /** grid area 名(见 index.vue 网格声明) */
  area: string
}

export interface ViewEntry {
  key: string
  /** i18n key 前缀下的视角名 */
  titleKey: string
  widgets: WidgetEntry[]
}

export const SCREEN_VIEWS: ViewEntry[] = [
  {
    key: 'overview',
    titleKey: 'screen.views.overview',
    widgets: [
      { key: 'kpi', component: KpiStrip, area: 'kpi' },
      { key: 'network', component: TrafficNetwork, area: 'network' },
      { key: 'models', component: ModelPanel, area: 'models' },
      { key: 'events', component: EventsPanel, area: 'events' },
      { key: 'trends', component: TrendPanel, area: 'trends' },
      { key: 'providers', component: ProviderPanel, area: 'providers' },
      { key: 'teams', component: TeamPanel, area: 'teams' },
    ],
  },
]
