<template>
  <section class="screen-frame network">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.network.title') }}</h2>
      <span class="sub">{{ t('screen.network.subtitle') }}</span>
      <div class="tail">
        <span class="legend">
          <i class="l-ok" />
          {{ t('screen.network.legendNormal') }}
        </span>
        <span class="legend">
          <i class="l-crit" />
          {{ t('screen.network.legendBroken') }}
        </span>
        <span class="legend">
          <i class="l-half" />
          {{ t('screen.network.legendProbe') }}
        </span>
      </div>
    </div>
    <div class="screen-fbody net-body">
      <canvas
        ref="canvasRef"
        class="net-canvas"
        @mousemove="onHover"
        @mouseleave="onLeave"
        @click="onClick"
      />
      <div v-if="panelNode" class="node-panel">
        <div class="np-h">
          <b>{{ panelNode.title }}</b>
          <span class="np-tag">{{ panelNode.tag }}</span>
          <span class="np-x" @click="panelNode = null">×</span>
        </div>
        <div v-for="r in panelNode.rows" :key="r[0]" class="np-row">
          <span>{{ r[0] }}</span>
          <b>{{ r[1] }}</b>
        </div>
        <div class="np-note">{{ panelNode.note }}</div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, inject, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { asProviders, asCircuits, asTeams, asStats } from '../data/sources'
import { stableColor, compactTokens, compactNumber, SCREEN_COLORS } from '../theme/screen-palette'

const { t } = useI18n()
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')
const locateSignal = inject<import('vue').Ref<string | null>>('screenLocate')

const tip = inject<{ show: (html: string, x: number, y: number) => void; hide: () => void }>(
  'screenTip',
)

const canvasRef = ref<HTMLCanvasElement>()
const panelNode = ref<{
  title: string
  tag: string
  rows: [string, string][]
  note: string
} | null>(null)

// ————— 数据收敛 —————
interface NetProvider {
  name: string
  state: 'ok' | 'half' | 'open'
  color: string
  openCount: number
  errorType?: string
}

const providers = computed(() => asProviders(screenData?.store.providers.data) ?? [])
const circuits = computed(() => asCircuits(screenData?.store.circuits.data)?.circuits ?? [])
const teams = computed(() => (asTeams(screenData?.store.team1d.data) ?? []).slice(0, 5))

// 未分组桶:后端契约 team_id=0 + 空 name,按 id 判而非名字判空(display_name 可为空串)
function teamLabel(id: number, name: string) {
  return id === 0 ? t('screen.teams.defaultGroup') : name
}
const stats = computed(() => asStats(screenData?.store.stats1d.data))

const netProviders = computed<NetProvider[]>(() => {
  const enabled = providers.value.filter((p) => p.status === 1).slice(0, 7)
  return enabled.map((p) => {
    const mine = circuits.value.filter((c) => c.provider === p.name)
    const anyOpen = mine.some((c) => c.state === 'open')
    const anyHalf = mine.some((c) => c.state === 'half_open')
    return {
      name: p.display_name || p.name,
      state: anyOpen ? 'open' : anyHalf ? 'half' : 'ok',
      color: stableColor(p.name),
      openCount: mine.length,
      errorType: mine[0]?.error_type,
    }
  })
})

// ————— 布局(设计坐标 920×410,与原型一致) —————
const W = 920
const H = 410
const PX = 148
const TX = 772
const CX = 460
const CY = 205

interface Node {
  x: number
  y: number
  r: number
  type: 'provider' | 'team' | 'core'
  name: string
  data: NetProvider | (typeof teams.value)[number] | null
}
const layout = computed<{
  nodes: Node[]
  links: { path: [number, number][]; color: string; alpha: number; dashed: boolean }[]
} | null>(() => {
  const ps = netProviders.value
  if (!ps.length) return null
  const nodes: Node[] = []
  const py = (i: number) => 46 + (H - 92) * (ps.length === 1 ? 0.5 : i / (ps.length - 1))
  ps.forEach((p, i) =>
    nodes.push({ x: PX, y: py(i), r: 24, type: 'provider', name: p.name, data: p }),
  )
  teams.value.forEach((tm, i) => {
    nodes.push({
      x: TX,
      y: 60 + 70 * i,
      r: 24,
      type: 'team',
      name: teamLabel(tm.team_id, tm.team_name),
      data: tm,
    })
  })
  nodes.push({ x: CX, y: CY, r: 34, type: 'core', name: 'CrossLink Core', data: null })

  const links: { path: [number, number][]; color: string; alpha: number; dashed: boolean }[] = []
  ps.forEach((p, i) => {
    const endY = CY + (py(i) - CY) * 0.16
    links.push({
      path: bez(PX + 13, py(i), 260, py(i), 330, endY, CX - 26, endY, 34),
      color: p.color,
      alpha: p.state === 'open' ? 0.22 : 0.32,
      dashed: p.state !== 'ok',
    })
  })
  const totalTok = teams.value.reduce((a, b) => a + b.total_tokens, 0) || 1
  teams.value.forEach((tm, i) => {
    const startY = CY + (60 + 70 * i - CY) * 0.16
    links.push({
      path: bez(CX + 26, startY, 590, startY, 660, 60 + 70 * i, TX - 13, 60 + 70 * i, 34),
      color: SCREEN_COLORS.cyan,
      alpha: 0.26 + Math.min(0.24, (tm.total_tokens / totalTok) * 0.5),
      dashed: false,
    })
  })
  return { nodes, links }
})

function bez(
  x0: number,
  y0: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  x1: number,
  y1: number,
  n: number,
): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const tt = i / n
    const u = 1 - tt
    pts.push([
      u * u * u * x0 + 3 * u * u * tt * c1x + 3 * u * tt * tt * c2x + tt * tt * tt * x1,
      u * u * u * y0 + 3 * u * u * tt * c1y + 3 * u * tt * tt * c2y + tt * tt * tt * y1,
    ])
  }
  return pts
}

// ————— 粒子 —————
interface Particle {
  t: number
  v: number
}
const parts: { linkIdx: number; items: Particle[] }[] = []
watch(layout, (l) => {
  parts.length = 0
  if (!l) return
  l.links.forEach((link, i) => {
    const cnt = link.dashed ? (link.alpha < 0.25 ? 0 : 2) : 5
    const items: Particle[] = []
    for (let k = 0; k < cnt; k++) items.push({ t: Math.random(), v: 0.004 + Math.random() * 0.005 })
    parts.push({ linkIdx: i, items })
  })
})

// ————— 渲染循环 —————
let raf = 0
let spinT = 0
let hoverName: string | null = null
// 定位信号驱动的持续高亮(供应商详情弹窗联动),优先于 hover
let highlightName: string | null = null

function pathAt(path: [number, number][], tt: number): [number, number] {
  const i = Math.min(path.length - 2, Math.max(0, Math.floor(tt * (path.length - 1))))
  const f = tt * (path.length - 1) - i
  return [
    path[i][0] + (path[i + 1][0] - path[i][0]) * f,
    path[i][1] + (path[i + 1][1] - path[i][1]) * f,
  ]
}

function hexA(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${a})`
}

function draw(ctx: CanvasRenderingContext2D) {
  const l = layout.value
  spinT += 0.012
  ctx.clearRect(0, 0, W, H)
  if (!l) {
    ctx.fillStyle = SCREEN_COLORS.ink3
    ctx.font = '13px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText(t('screen.network.empty'), W / 2, H / 2)
    return
  }
  // 链路
  l.links.forEach((link, i) => {
    const dim = hoverName && !linkPasses(link, i)
    ctx.beginPath()
    link.path.forEach((pt, j) => (j ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
    ctx.strokeStyle = hexA(link.color, dim ? 0.08 : link.alpha)
    ctx.lineWidth = 1.4
    if (link.dashed) ctx.setLineDash([6, 6])
    ctx.stroke()
    ctx.setLineDash([])
    const ps = parts[i]?.items ?? []
    ps.forEach((p) => {
      p.t = (p.t + p.v) % 1
      const pos = pathAt(link.path, p.t)
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], 3.4, 0, 6.2832)
      ctx.fillStyle = hexA(link.color, 0.16)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], 1.7, 0, 6.2832)
      ctx.fillStyle = hexA(link.color, 0.95)
      ctx.fill()
    })
  })
  // 核心节点
  drawCore(ctx)
  // 供应商节点
  netProviders.value.forEach((p, i) => {
    drawPNode(
      ctx,
      p,
      46 + (H - 92) * (netProviders.value.length === 1 ? 0.5 : i / (netProviders.value.length - 1)),
    )
  })
  // 租户节点
  teams.value.forEach((tm, i) =>
    drawTNode(
      ctx,
      teamLabel(tm.team_id, tm.team_name),
      compactTokens(tm.total_tokens),
      60 + 70 * i,
    ),
  )
}

function linkPasses(_link: { color: string }, idx: number): boolean {
  // hover 高亮:供应商节点名匹配其颜色即可(简化:按索引对应前 N 条链路)
  const l = layout.value
  if (!l) return false
  const node = l.nodes.find((n) => n.name === (highlightName ?? hoverName))
  if (!node) return false
  if (node.type === 'provider') {
    const pi = netProviders.value.findIndex((p) => p.name === node.name)
    return idx === pi
  }
  if (node.type === 'team') {
    const ti = teams.value.findIndex((tm) => teamLabel(tm.team_id, tm.team_name) === node.name)
    return idx === netProviders.value.length + ti
  }
  return true // core:全部高亮
}

function drawCore(ctx: CanvasRenderingContext2D) {
  const s = stats.value
  const pulse = (Math.sin(spinT * 2) + 1) / 2
  ctx.beginPath()
  ctx.arc(CX, CY, 40 + pulse * 8, 0, 6.2832)
  ctx.fillStyle = `rgba(34,211,238,${0.05 - pulse * 0.03})`
  ctx.fill()
  ctx.beginPath()
  ctx.arc(CX, CY, 34, 0, 6.2832)
  ctx.strokeStyle = 'rgba(34,211,238,0.4)'
  ctx.lineWidth = 1
  ctx.setLineDash([4, 9])
  ctx.lineDashOffset = spinT * 10
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineDashOffset = 0
  ctx.beginPath()
  ctx.arc(CX, CY, 25, 0, 6.2832)
  ctx.fillStyle = 'rgba(10,20,38,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,200,255,0.5)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(CX, CY, 11 + pulse * 2, 0, 6.2832)
  ctx.fillStyle = `rgba(34,211,238,${0.75 + pulse * 0.25})`
  ctx.shadowColor = '#22d3ee'
  ctx.shadowBlur = 18
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.textAlign = 'center'
  ctx.font = '700 12.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink1
  ctx.fillText('CrossLink Core', CX, CY + 52)
  ctx.font = '10.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink3
  ctx.fillText(
    s
      ? `${compactNumber(s.total_requests)} ${t('screen.kpi.unitTimes')} · ${compactTokens(s.total_tokens)}`
      : t('screen.network.loading'),
    CX,
    CY + 68,
  )
}

function drawPNode(ctx: CanvasRenderingContext2D, p: NetProvider, y: number) {
  const x = PX
  ctx.beginPath()
  ctx.arc(x, y, 13, 0, 6.2832)
  ctx.fillStyle = hexA(p.color, 0.13)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, 7, 0, 6.2832)
  ctx.fillStyle = p.state === 'open' ? SCREEN_COLORS.crit : p.color
  ctx.shadowColor = p.state === 'open' ? SCREEN_COLORS.crit : p.color
  ctx.shadowBlur = 10
  ctx.fill()
  ctx.shadowBlur = 0
  if (p.state === 'open') {
    const pulse = (Math.sin(spinT * 3) + 1) / 2
    ctx.beginPath()
    ctx.arc(x, y, 15 + pulse * 6, 0, 6.2832)
    ctx.strokeStyle = `rgba(255,107,107,${0.75 - pulse * 0.5})`
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + 11, y - 11, 7, 0, 6.2832)
    ctx.fillStyle = SCREEN_COLORS.crit
    ctx.fill()
    ctx.fillStyle = '#0a1220'
    ctx.font = '700 9.5px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText('!', x + 11, y - 7.8)
  }
  if (p.state === 'half') {
    ctx.beginPath()
    ctx.arc(x, y, 17, 0, 6.2832)
    ctx.strokeStyle = 'rgba(251,191,36,0.6)'
    ctx.setLineDash([3, 4])
    ctx.lineDashOffset = spinT * 6
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineDashOffset = 0
  }
  ctx.textAlign = 'center'
  ctx.font = '600 11.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink1
  ctx.fillText(p.name, x, y - 22)
  ctx.font = '9.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink3
  ctx.fillText(
    p.state === 'open'
      ? t('screen.providers.stateOpen')
      : p.state === 'half'
        ? t('screen.providers.stateHalf')
        : t('screen.providers.stateOk'),
    x,
    y + 28,
  )
}

function drawTNode(ctx: CanvasRenderingContext2D, name: string, sub: string, y: number) {
  const x = TX
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, 6.2832)
  ctx.fillStyle = 'rgba(34,211,238,0.12)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, 5.5, 0, 6.2832)
  ctx.fillStyle = '#7ee6f4'
  ctx.shadowColor = '#22d3ee'
  ctx.shadowBlur = 8
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.textAlign = 'center'
  ctx.font = '600 11.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink1
  ctx.fillText(name, x, y - 20)
  ctx.font = '9.5px system-ui, "Microsoft YaHei"'
  ctx.fillStyle = SCREEN_COLORS.ink3
  ctx.fillText(sub, x, y + 24)
}

function loop() {
  const cv = canvasRef.value
  if (!cv) return
  const ctx = cv.getContext('2d')
  if (ctx) draw(ctx)
  raf = requestAnimationFrame(loop)
}

onMounted(() => {
  const cv = canvasRef.value
  if (cv) {
    cv.width = W
    cv.height = H
  }
  raf = requestAnimationFrame(loop)
})
onUnmounted(() => cancelAnimationFrame(raf))

// ————— 交互:hover 提示 / 点击面板 —————
function findNode(e: MouseEvent): Node | null {
  const l = layout.value
  const cv = canvasRef.value
  if (!l || !cv) return null
  const r = cv.getBoundingClientRect()
  const mx = ((e.clientX - r.left) / r.width) * W
  const my = ((e.clientY - r.top) / r.height) * H
  let best: Node | null = null
  let bd = 1e9
  l.nodes.forEach((n) => {
    const d = Math.hypot(mx - n.x, my - n.y)
    if (d < n.r && d < bd) {
      bd = d
      best = n
    }
  })
  return best
}

function onHover(e: MouseEvent) {
  const n = findNode(e)
  const cv = canvasRef.value
  if (cv) cv.style.cursor = n ? 'pointer' : 'default'
  if (!n) {
    tip?.hide()
    hoverName = null
    return
  }
  hoverName = n.name
  let sub: string
  if (n.type === 'provider') {
    const p = n.data as NetProvider
    sub =
      p.state === 'open'
        ? `${t('screen.providers.stateOpen')} · ${p.errorType || 'upstream'}`
        : p.state === 'half'
          ? t('screen.providers.stateHalf')
          : t('screen.providers.stateOk')
  } else if (n.type === 'team') {
    const tm = n.data as (typeof teams.value)[number]
    sub = `${compactTokens(tm.total_tokens)} · ${t('screen.kpi.unitTimes')} ${compactNumber(tm.total_requests)}`
  } else {
    sub = t('screen.network.coreSub')
  }
  tip?.show(
    `<b>${n.name}</b><div style="color:#63789c;font-size:11px;margin-top:2px">${sub}</div>`,
    e.clientX,
    e.clientY,
  )
}

function onLeave() {
  tip?.hide()
  hoverName = null
}

function onClick(e: MouseEvent) {
  const n = findNode(e)
  if (!n) {
    panelNode.value = null
    return
  }
  openNodePanel(n)
}

// 「在网络中定位」:供应商详情弹窗触发的跨模块联动
if (locateSignal) {
  watch(locateSignal, (name) => {
    if (!name) return
    const n = layout.value?.nodes.find((x) => x.name === name)
    if (n) {
      highlightName = name
      openNodePanel(n)
    }
    locateSignal.value = null
  })
}

function openNodePanel(n: Node) {
  if (n.type === 'provider') {
    const p = n.data as NetProvider
    panelNode.value = {
      title: p.name,
      tag:
        p.state === 'open'
          ? t('screen.providers.stateOpen')
          : p.state === 'half'
            ? t('screen.providers.stateHalf')
            : t('screen.providers.stateOk'),
      rows: [
        [t('screen.network.circuits'), p.openCount > 0 ? String(p.openCount) : '0'],
        [t('screen.network.errorType'), p.errorType || '—'],
      ],
      note:
        p.state === 'open'
          ? t('screen.network.openNote')
          : p.state === 'half'
            ? t('screen.network.halfNote')
            : t('screen.network.okNote'),
    }
  } else if (n.type === 'team') {
    const tm = n.data as (typeof teams.value)[number]
    panelNode.value = {
      title: teamLabel(tm.team_id, tm.team_name),
      tag: t('screen.network.tenant'),
      rows: [
        [t('screen.kpi.tokens'), compactTokens(tm.total_tokens)],
        [t('screen.kpi.cost'), tm.total_cost.toFixed(2)],
        [t('screen.kpi.requests'), compactNumber(tm.total_requests)],
      ],
      note: t('screen.network.tenantNote'),
    }
  } else {
    const s = stats.value
    panelNode.value = {
      title: 'CrossLink Core',
      tag: t('screen.network.engine'),
      rows: s
        ? [
            [t('screen.kpi.requests'), compactNumber(s.total_requests)],
            [t('screen.kpi.tokens'), compactTokens(s.total_tokens)],
            [t('screen.perf.latency'), `${Math.round(s.avg_latency_ms)}ms`],
            [
              t('screen.perf.ttft'),
              s.avg_first_token_ms != null ? `${Math.round(s.avg_first_token_ms)}ms` : '—',
            ],
          ]
        : [[t('screen.network.loading'), '…']],
      note: t('screen.network.coreNote'),
    }
  }
}
</script>

<style lang="less" scoped>
.network {
  .tail {
    margin-inline-start: auto;
    display: flex;
    gap: 14px;
    align-items: center;
    font-size: 11px;
    color: var(--scr-ink-3);

    .legend {
      display: flex;
      align-items: center;
      gap: 5px;

      i {
        width: 14px;
        height: 2px;
        border-radius: 1px;
        display: inline-block;
      }
      .l-ok {
        background: var(--scr-cyan);
      }
      .l-crit {
        background: var(--scr-crit);
      }
      .l-half {
        background: var(--scr-warn);
      }
    }
  }
}

.net-body {
  border-radius: 10px;
  overflow: hidden;
  background: radial-gradient(60% 70% at 50% 50%, rgba(34, 211, 238, 0.045), transparent 75%);
}

.net-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.node-panel {
  position: absolute;
  right: 10px;
  top: 10px;
  z-index: 5;
  width: 248px;
  padding: 12px 14px;
  font-size: 12.5px;
  background: rgba(8, 15, 29, 0.92);
  border: 1px solid var(--scr-line-hi);
  border-radius: 12px;
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);

  .np-h {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    b {
      font-size: 14px;
    }
    .np-tag {
      font-size: 11px;
      color: var(--scr-ink-3);
    }
    .np-x {
      margin-inline-start: auto;
      cursor: pointer;
      color: var(--scr-ink-3);
      font-size: 15px;
      padding: 0 3px;

      &:hover {
        color: var(--scr-ink-1);
      }
    }
  }
  .np-row {
    display: flex;
    justify-content: space-between;
    padding: 3.5px 0;
    color: var(--scr-ink-2);
    border-bottom: 1px dashed rgba(120, 175, 255, 0.1);

    b {
      color: var(--scr-ink-1);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }
  .np-note {
    margin-top: 8px;
    font-size: 11.5px;
    color: var(--scr-ink-3);
    line-height: 1.5;
  }
}
</style>
