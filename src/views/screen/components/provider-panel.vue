<template>
  <section class="screen-frame">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.providers.title') }}</h2>
      <span class="sub">
        {{
          openCount > 0
            ? t('screen.providers.hasOpen', { n: openCount })
            : t('screen.providers.allOk')
        }}
      </span>
    </div>
    <div class="screen-fbody plist">
      <div
        v-for="p in rows"
        :key="p.name"
        class="prow"
        :class="{ alert: p.state === 'open' }"
        @click="openDetail(p.name)"
      >
        <span class="dot" :class="p.state" />
        <span class="pn">
          {{ p.name }}
          <span class="pst" :class="p.state">{{ stateText(p.state) }}</span>
        </span>
        <span class="pq">
          {{ t('screen.providers.circuits') }}
          <b :class="{ crit: p.state === 'open' }">{{ p.circuits }}</b>
        </span>
      </div>
      <div v-if="!rows.length" class="empty">{{ t('screen.providers.empty') }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { asProviders, asCircuits } from '../data/sources'

const { t } = useI18n()
const openModal = inject<(type: string, arg: unknown) => void>('screenModal')
function openDetail(name: string) {
  openModal?.('provider', name)
}
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')

const rows = computed(() => {
  const ps = asProviders(screenData?.store.providers.data) ?? []
  const cs = asCircuits(screenData?.store.circuits.data)?.circuits ?? []
  return ps
    .filter((p) => p.status === 1)
    .map((p) => {
      const mine = cs.filter((c) => c.provider === p.name)
      const state = mine.some((c) => c.state === 'open')
        ? 'open'
        : mine.some((c) => c.state === 'half_open')
          ? 'half'
          : 'ok'
      return { name: p.display_name || p.name, state, circuits: mine.length }
    })
})

const openCount = computed(() => rows.value.filter((r) => r.state === 'open').length)

function stateText(s: string) {
  return t(`screen.providers.state${s === 'ok' ? 'Ok' : s === 'half' ? 'Half' : 'Open'}`)
}
</script>

<style lang="less" scoped>
.plist {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}

.prow {
  cursor: pointer;
  display: grid;
  grid-template-columns: 10px 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 5px 8px;
  border-radius: 8px;
  border: 1px solid transparent;

  &.alert {
    border-color: rgba(255, 107, 107, 0.35);
    background: rgba(255, 107, 107, 0.06);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;

    &.ok {
      background: var(--scr-ok);
      box-shadow: 0 0 6px var(--scr-ok);
    }
    &.half {
      background: var(--scr-warn);
      box-shadow: 0 0 6px var(--scr-warn);
      animation: scr-pv-breathe 2s infinite;
    }
    &.open {
      background: var(--scr-crit);
      box-shadow: 0 0 8px var(--scr-crit);
      animation: scr-pv-breathe 1.1s infinite;
    }
  }
  .pn {
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    .pst {
      font-size: 10px;
      font-weight: 500;
      margin-inline-start: 6px;
      padding: 0 5px;
      border-radius: 4px;

      &.ok {
        color: var(--scr-ok);
        background: rgba(52, 211, 153, 0.1);
      }
      &.half {
        color: var(--scr-warn);
        background: rgba(251, 191, 36, 0.1);
      }
      &.open {
        color: var(--scr-crit);
        background: rgba(255, 107, 107, 0.14);
      }
    }
  }
  .pq {
    font-size: 11px;
    color: var(--scr-ink-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    b {
      color: var(--scr-ink-2);
      font-weight: 600;

      &.crit {
        color: var(--scr-crit);
      }
    }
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

@keyframes scr-pv-breathe {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>
