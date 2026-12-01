<template>
  <div ref="hostRef" class="screen-host">
    <div class="screen-root" :style="scaleStyle">
      <ScreenHeader
        :last-refresh-at="data.lastRefreshAt.value"
        :refresh-ms="refreshMs"
        @change-interval="onChangeInterval"
      />
      <main class="screen-grid" @mousemove="onFrameGlow">
        <component
          :is="w.component"
          v-for="w in activeView.widgets"
          :key="w.key"
          :style="{ gridArea: w.area }"
          class="screen-widget"
        />
      </main>
      <div ref="tipRef" class="screen-tip" />
      <ScreenModal v-model:open="modalOpen" :title="modalTitle">
        <KpiDetail v-if="modalType === 'kpi'" :metric="kpiMetric" />
        <ProviderDetail v-else-if="modalType === 'provider'" :provider-name="providerName" />
        <ModelDetail
          v-else-if="modalType === 'model' && modelArg"
          :model="modelArg"
          :pct="modelArg.pct"
        />
        <TeamDetail v-else-if="modalType === 'team' && teamArg" :team="teamArg" />
      </ScreenModal>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, provide, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import ScreenHeader from './components/screen-header.vue'
import ScreenModal from './components/screen-modal.vue'
import KpiDetail from './components/detail/kpi-detail.vue'
import ProviderDetail from './components/detail/provider-detail.vue'
import ModelDetail from './components/detail/model-detail.vue'
import TeamDetail from './components/detail/team-detail.vue'
import type { ModelDistribution, TeamStat } from '@/types'
import { useScreenScale } from './composables/use-screen-scale'
import { useScreenData } from './composables/use-screen-data'
import { useScreenEvents } from './data/screen-events'
import { SCREEN_VIEWS } from './registry/widgets'
import { asCircuits } from './data/sources'

// —— 视角:一期只有总览;后续 CEO/财务/业务 = 注册表加条目 ——
const activeView = computed(() => SCREEN_VIEWS[0])

// —— 分辨率适配(1920×1080 设计稿 → 等比缩放居中) ——
const hostRef = ref<HTMLElement>()
const { style: scaleStyle } = useScreenScale(hostRef)

// —— 数据层:统一轮询时钟,切走即停 ——
const refreshMs = ref(15_000)
const data = useScreenData({ intervalMs: refreshMs.value })
const events = useScreenEvents()

watch(
  () => data.store.circuits.data,
  (snap) => events.ingestCircuits(asCircuits(snap)),
)

// —— 详情弹窗:widget 点击 → openScreenModal(type, arg) ——
type ModalType = 'kpi' | 'provider' | 'model' | 'team'
const modalOpen = ref(false)
const modalType = ref<ModalType | null>(null)
const modalArg = ref<unknown>(null)
const locateSignal = ref<string | null>(null)

type KpiMetricKey = 'requests' | 'tokens' | 'cost' | 'errorRate'
const kpiMetric = computed<KpiMetricKey>(() =>
  modalType.value === 'kpi' ? ((modalArg.value as KpiMetricKey) ?? 'requests') : 'requests',
)
const providerName = computed(() =>
  modalType.value === 'provider' ? ((modalArg.value as string) ?? '') : '',
)
const modelArg = computed(() =>
  modalType.value === 'model' ? (modalArg.value as ModelDistribution & { pct: number }) : undefined,
)
const teamArg = computed(() =>
  modalType.value === 'team' ? (modalArg.value as TeamStat) : undefined,
)
const { t } = useI18n()
const modalTitle = computed(() => {
  switch (modalType.value) {
    case 'kpi':
      return t(`screen.detail.kpiTitle.${kpiMetric.value}`)
    case 'provider':
      return providerName.value
    case 'model':
      return modelArg.value?.model ?? ''
    case 'team':
      return teamArg.value
        ? teamArg.value.team_id === 0
          ? t('screen.teams.defaultGroup')
          : teamArg.value.team_name
        : ''
    default:
      return ''
  }
})

function openScreenModal(type: ModalType, arg: unknown) {
  modalType.value = type
  modalArg.value = arg
  modalOpen.value = true
}
provide('screenModal', openScreenModal)
provide('screenLocate', locateSignal)
// 「在网络中定位」触发时收起弹窗,由 traffic-network 响应信号
watch(locateSignal, (v) => {
  if (v) modalOpen.value = false
})

// 面板跟随眩光:事件委托,把光标位置写成百分比 CSS 变量(相对各面板自身)
function onFrameGlow(e: MouseEvent) {
  const frame = (e.target as HTMLElement).closest?.('.screen-frame') as HTMLElement | null
  if (!frame) return
  const r = frame.getBoundingClientRect()
  if (!r.width || !r.height) return
  frame.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%')
  frame.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%')
}

function onChangeInterval(ms: number) {
  refreshMs.value = ms
  data.setIntervalMs(ms)
}

// —— tooltip 通道:canvas 网络图无法用 a-tooltip,走共享浮层 ——
const tipRef = ref<HTMLElement>()
provide('screenTip', {
  show(html: string, x: number, y: number) {
    const el = tipRef.value
    if (!el) return
    el.innerHTML = html
    el.style.display = 'block'
    el.style.left = `${Math.min(x + 14, window.innerWidth - 300)}px`
    el.style.top = `${y + 14}px`
  },
  hide() {
    if (tipRef.value) tipRef.value.style.display = 'none'
  },
})

provide('screenData', data)
provide('screenEvents', events)

onMounted(() => data.start())
onUnmounted(() => data.stop())
</script>

<style lang="less">
// 非 scoped:大屏整页深色主题,类名一律 screen- 前缀避免外泄
.screen-host {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #03060d;
}

.screen-root {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: #eaf2ff;
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    'Microsoft YaHei',
    sans-serif;
  background:
    radial-gradient(1100px 520px at 50% -8%, rgba(76, 154, 255, 0.08), transparent 62%),
    radial-gradient(900px 480px at 88% 108%, rgba(34, 211, 238, 0.05), transparent 60%), #060b16;

  // 主题变量(图表组件从 screen-palette.ts 取同源色值)
  --scr-line: rgba(120, 175, 255, 0.14);
  --scr-line-hi: rgba(120, 200, 255, 0.38);
  --scr-ink-1: #eaf2ff;
  --scr-ink-2: #a8bcd9;
  --scr-ink-3: #63789c;
  --scr-ok: #34d399;
  --scr-warn: #fbbf24;
  --scr-crit: #ff6b6b;
  --scr-cyan: #22d3ee;
}

.screen-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 14px;
  padding: 14px 24px;
  // 行高总和 900 + 间隙 28 + 内边距 28 + 顶栏 72 + 顶栏下边框 ≈ 1080
  grid-template-rows: 138px 468px 318px;
  grid-template-columns: repeat(12, 1fr);
  grid-template-areas:
    'kpi kpi kpi kpi kpi kpi kpi kpi kpi kpi kpi kpi'
    'network network network network network network models models models events events events'
    'trends trends trends providers providers providers teams teams teams events events events';
}

.screen-widget {
  min-width: 0;
  min-height: 0;
}

// 玻璃面板(所有 widget 外框共用)
.screen-frame {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  padding: 14px 16px 12px;
  border: 1px solid var(--scr-line);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(19, 31, 55, 0.66), rgba(10, 18, 34, 0.82));
  backdrop-filter: blur(10px);
  // hover:边框亮起 + 轻浮起 + 跟随光标的眩光(--mx/--my 由壳层事件委托写入)
  transition:
    border-color 0.25s ease,
    transform 0.25s ease,
    box-shadow 0.25s ease;

  &::before {
    content: '';
    position: absolute;
    left: 18px;
    right: 18px;
    top: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.4), transparent);
    opacity: 0.6;
    pointer-events: none;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 14px;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.25s ease;
    background: radial-gradient(
      560px circle at var(--mx, 50%) var(--my, 50%),
      rgba(120, 180, 255, 0.09),
      transparent 55%
    );
  }

  &:hover {
    border-color: var(--scr-line-hi);
    transform: translateY(-2px);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.38);

    &::after {
      opacity: 1;
    }
  }
}

.screen-fhead {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
  flex: none;

  .cube {
    width: 7px;
    height: 7px;
    border-radius: 2px;
    background: var(--scr-cyan);
    transform: rotate(45deg);
    align-self: center;
    box-shadow: 0 0 8px rgba(34, 211, 238, 0.6);
  }
  h2 {
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: 0.5px;
    margin: 0;
  }
  .sub {
    font-size: 11px;
    color: var(--scr-ink-3);
  }
}

.screen-fbody {
  flex: 1;
  min-height: 0;
  position: relative;
}

// 共享浮层 tooltip(canvas 网络图用)
.screen-tip {
  position: fixed;
  z-index: 99;
  display: none;
  max-width: 280px;
  padding: 8px 12px;
  font-size: 12.5px;
  color: var(--scr-ink-1);
  background: rgba(8, 15, 29, 0.95);
  border: 1px solid var(--scr-line-hi);
  border-radius: 9px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.55);
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .screen-root * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>
