<template>
  <section class="screen-frame">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.events.title') }}</h2>
      <span class="sub">{{ t('screen.events.subtitle') }}</span>
      <div class="live">
        <span class="d" />
        LIVE
      </div>
    </div>
    <div class="screen-fbody elist">
      <div v-for="e in events" :key="e.id" class="evt" :class="`t-${e.type}`">
        <span class="eico">{{ icon(e.type) }}</span>
        <div>
          <div class="eh">
            <b>{{ label(e.type) }}</b>
            <time>{{ timeText(e.at) }}</time>
          </div>
          <div class="ep">
            {{ e.subject }}
            <span v-if="e.detail">· {{ e.detail }}</span>
          </div>
        </div>
      </div>
      <div v-if="!events.length" class="empty">{{ t('screen.events.empty') }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { inject } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ScreenEventType } from '../data/screen-events'

const { t } = useI18n()
const screenEvents =
  inject<ReturnType<typeof import('../data/screen-events').useScreenEvents>>('screenEvents')
const events = screenEvents?.events ?? []

function label(type: ScreenEventType) {
  return t(`screen.events.type.${type}`)
}
function icon(type: ScreenEventType) {
  return (
    { circuitOpen: '⚡', circuitHalfOpen: '◎', circuitClosed: '✓', anomaly: '⚠', notice: 'ℹ' }[
      type
    ] ?? '·'
  )
}
function timeText(at: number) {
  const d = new Date(at)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
</script>

<style lang="less" scoped>
.live {
  margin-inline-start: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--scr-ok);
  padding: 2px 9px;
  border: 1px solid var(--scr-line);
  border-radius: 999px;

  .d {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--scr-ok);
    box-shadow: 0 0 6px var(--scr-ok);
    animation: scr-evt-breathe 2s infinite;
  }
}

.elist {
  overflow: hidden auto;
  margin: 0 -6px;
  padding: 0 6px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--scr-line-hi);
    border-radius: 2px;
  }
}

.evt {
  display: grid;
  grid-template-columns: 26px 1fr;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px solid rgba(120, 175, 255, 0.07);
  border-radius: 8px;
  cursor: pointer;
  transition:
    background 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: rgba(76, 154, 255, 0.07);
    transform: translateX(2px);
  }

  .eico {
    width: 24px;
    height: 24px;
    border-radius: 8px;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 700;
    margin-top: 1px;
  }
  .eh {
    display: flex;
    align-items: baseline;
    gap: 8px;

    b {
      font-size: 12.5px;
    }
    time {
      margin-inline-start: auto;
      font-size: 10.5px;
      color: var(--scr-ink-3);
      font-variant-numeric: tabular-nums;
    }
  }
  .ep {
    font-size: 11.5px;
    color: var(--scr-ink-2);
    margin-top: 2px;
    line-height: 1.45;
  }

  &.t-circuitOpen .eico {
    color: var(--scr-crit);
    background: rgba(255, 107, 107, 0.14);
    border: 1px solid rgba(255, 107, 107, 0.33);
  }
  &.t-circuitOpen b {
    color: var(--scr-crit);
  }
  &.t-circuitHalfOpen .eico {
    color: var(--scr-warn);
    background: rgba(251, 191, 36, 0.13);
    border: 1px solid rgba(251, 191, 36, 0.33);
  }
  &.t-circuitHalfOpen b {
    color: var(--scr-warn);
  }
  &.t-circuitClosed .eico {
    color: var(--scr-ok);
    background: rgba(52, 211, 153, 0.13);
    border: 1px solid rgba(52, 211, 153, 0.33);
  }
  &.t-circuitClosed b {
    color: var(--scr-ok);
  }
  &.t-anomaly .eico,
  &.t-notice .eico {
    color: #a78bfa;
    background: rgba(167, 139, 250, 0.13);
    border: 1px solid rgba(167, 139, 250, 0.33);
  }
  &.t-anomaly b,
  &.t-notice b {
    color: #a78bfa;
  }
}

.empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
  color: var(--scr-ink-3);
}

@keyframes scr-evt-breathe {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>
