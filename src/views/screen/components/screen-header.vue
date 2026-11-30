<template>
  <header class="scr-header">
    <div class="brand">
      <div class="logo-mark" />
      <div class="bt">
        {{ t('screen.brand') }}
        <em>AI INFRASTRUCTURE</em>
      </div>
    </div>

    <nav class="views">
      <div v-for="v in viewTabs" :key="v.key" class="vt" :class="{ on: v.key === activeKey }">
        {{ t(v.titleKey) }}
      </div>
    </nav>

    <div class="hd-right">
      <div class="sys-chip">
        <span class="d" :class="allHealthy ? 'ok' : 'warn'" />
        {{ allHealthy ? t('screen.systemOk') : t('screen.systemDegraded') }}
      </div>
      <div class="rf">
        {{ t('screen.refresh') }}
        <div class="opts">
          <span
            v-for="o in INTERVALS"
            :key="o.ms"
            class="o"
            :class="{ on: o.ms === refreshMs }"
            @click="emit('changeInterval', o.ms)"
          >
            {{ o.label }}
          </span>
        </div>
      </div>
      <div class="lrf">
        {{ t('screen.lastRefresh') }}
        <b>{{ lastRefreshText }}</b>
      </div>
      <div class="clock">
        {{ clockText }}
        <small>{{ dateText }}</small>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { SCREEN_VIEWS } from '../registry/widgets'

const props = defineProps<{
  lastRefreshAt?: number
  refreshMs: number
}>()
const emit = defineEmits<{ changeInterval: [ms: number] }>()

const { t } = useI18n()

const INTERVALS = [
  { ms: 10_000, label: '10s' },
  { ms: 15_000, label: '15s' },
  { ms: 30_000, label: '30s' },
  { ms: 60_000, label: '60s' },
]

// 一期只有总览视角;注册表里登记的才出现在 tabs
const viewTabs = SCREEN_VIEWS
const activeKey = computed(() => SCREEN_VIEWS[0].key)

// 系统健康度:有 open 电路即降级
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')
const allHealthy = computed(() => {
  const raw = screenData?.store.circuits.data as { circuits: { state: string }[] } | undefined
  return !(raw?.circuits ?? []).some((c) => c.state === 'open')
})

function p2(x: number) {
  return String(x).padStart(2, '0')
}
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = new Date()), 1000)
})
onUnmounted(() => timer && clearInterval(timer))

const clockText = computed(
  () => `${p2(now.value.getHours())}:${p2(now.value.getMinutes())}:${p2(now.value.getSeconds())}`,
)
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
const dateText = computed(() => {
  const n = now.value
  return `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())} ${t(`screen.weekday.${WEEKDAYS[n.getDay()]}`)}`
})
const lastRefreshText = computed(() => {
  const at = props.lastRefreshAt
  if (!at) return '--:--:--'
  const d = new Date(at)
  return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
})
</script>

<style lang="less" scoped>
.scr-header {
  height: 72px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 30px;
  padding: 0 24px;
  border-bottom: 1px solid var(--scr-line);
  background: linear-gradient(180deg, rgba(76, 154, 255, 0.06), transparent);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;

  .logo-mark {
    width: 30px;
    height: 30px;
    position: relative;
    flex: none;

    &::before,
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 7px;
      border: 1.5px solid var(--scr-cyan);
      transform: rotate(45deg);
    }
    &::after {
      border-color: #4c9aff;
      transform: rotate(45deg) scale(0.62);
      opacity: 0.85;
    }
  }
  .bt {
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.5px;

    em {
      font-style: normal;
      color: var(--scr-cyan);
      font-size: 12px;
      font-weight: 600;
      margin-left: 8px;
      letter-spacing: 2px;
    }
  }
}

.views {
  display: flex;
  gap: 4px;

  .vt {
    padding: 7px 16px;
    border-radius: 8px;
    font-size: 14px;
    color: var(--scr-ink-2);
    position: relative;

    &.on {
      color: var(--scr-ink-1);
      border: 1px solid var(--scr-line-hi);
      background: rgba(34, 211, 238, 0.1);

      &::after {
        content: '';
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 3px;
        height: 2px;
        border-radius: 1px;
        background: var(--scr-cyan);
        box-shadow: 0 0 8px var(--scr-cyan);
      }
    }
  }
}

.hd-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 22px;
}

.sys-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: var(--scr-ink-2);
  padding: 5px 12px;
  border: 1px solid var(--scr-line);
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.06);

  .d {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    animation: scr-breathe 2.4s infinite;

    &.ok {
      background: var(--scr-ok);
      box-shadow: 0 0 7px var(--scr-ok);
    }
    &.warn {
      background: var(--scr-warn);
      box-shadow: 0 0 7px var(--scr-warn);
    }
  }
}

@keyframes scr-breathe {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

.rf {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: var(--scr-ink-3);

  .opts {
    display: flex;
    gap: 3px;
  }
  .o {
    padding: 2px 9px;
    border-radius: 6px;
    font-size: 12px;
    color: var(--scr-ink-3);
    cursor: pointer;
    border: 1px solid transparent;

    &.on {
      color: var(--scr-ink-1);
      border-color: var(--scr-line-hi);
      background: rgba(255, 255, 255, 0.05);
    }
  }
}

.lrf {
  font-size: 12px;
  color: var(--scr-ink-3);
  font-variant-numeric: tabular-nums;

  b {
    color: var(--scr-ink-2);
    font-weight: 600;
  }
}

.clock {
  font-size: 26px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 1px;

  small {
    display: block;
    font-size: 10.5px;
    color: var(--scr-ink-3);
    font-weight: 400;
    letter-spacing: 0.5px;
    text-align: right;
  }
}
</style>
