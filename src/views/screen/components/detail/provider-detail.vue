<template>
  <div>
    <div class="scr-m-stats">
      <div>
        <b :style="{ color: stateColor }">{{ stateText }}</b>
        <span>{{ t('screen.detail.state') }}</span>
      </div>
      <div>
        <b>{{ circuits.length || 0 }}</b>
        <span>{{ t('screen.detail.circuits') }}</span>
      </div>
      <div>
        <b>{{ adapterType || '—' }}</b>
        <span>{{ t('screen.detail.adapter') }}</span>
      </div>
      <div v-if="recoverIn !== null">
        <b>{{ recoverIn }}s</b>
        <span>{{ t('screen.detail.recoverIn') }}</span>
      </div>
    </div>

    <div class="scr-m-note">
      <template v-if="circuits.length">
        <div v-for="c in circuits" :key="c.provider + c.model" class="circuit-line">
          <span class="dot" :class="c.state" />
          {{ c.model || t('screen.detail.accountCircuit') }}
          ·
          {{
            c.state === 'open' ? t('screen.providers.stateOpen') : t('screen.providers.stateHalf')
          }}
          · {{ c.error_type || 'upstream' }}
          <template v-if="c.state === 'half_open' && c.recover_in_seconds > 0">
            · {{ t('screen.detail.recoverIn') }} {{ c.recover_in_seconds }}s
          </template>
        </div>
      </template>
      <template v-else>{{ t('screen.detail.noCircuits') }}</template>
      {{ t('screen.detail.circuitPolicy') }}
    </div>

    <div style="margin-top: 12px">
      <span class="scr-m-link" @click="locate">{{ t('screen.detail.locateInNetwork') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { asProviders, asCircuits } from '../../data/sources'
import type { ProviderCircuit } from '@/types'

const props = defineProps<{ providerName: string }>()

const { t } = useI18n()
const screenData =
  inject<ReturnType<typeof import('../../composables/use-screen-data').useScreenData>>('screenData')
const locateSignal = inject<{ value: string | null }>('screenLocate')

const provider = computed(() => {
  const list = asProviders(screenData?.store.providers.data) ?? []
  return list.find((p) => p.display_name === props.providerName || p.name === props.providerName)
})

const circuits = computed<ProviderCircuit[]>(() => {
  const snap = asCircuits(screenData?.store.circuits.data)
  if (!snap || !provider.value) return []
  return snap.circuits.filter((c) => c.provider === provider.value!.name)
})

const adapterType = computed(() => provider.value?.adapter_type || '')
const anyOpen = computed(() => circuits.value.some((c) => c.state === 'open'))
const anyHalf = computed(() => circuits.value.some((c) => c.state === 'half_open'))
const stateColor = computed(() =>
  anyOpen.value ? 'var(--scr-crit)' : anyHalf.value ? 'var(--scr-warn)' : 'var(--scr-ok)',
)
const stateText = computed(() =>
  anyOpen.value
    ? t('screen.providers.stateOpen')
    : anyHalf.value
      ? t('screen.providers.stateHalf')
      : t('screen.providers.stateOk'),
)
const recoverIn = computed(() => {
  const half = circuits.value.find((c) => c.state === 'half_open')
  return half ? half.recover_in_seconds : null
})

function locate() {
  if (locateSignal) locateSignal.value = props.providerName
}
</script>

<style lang="less" scoped>
.circuit-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  font-size: 12.5px;
  color: #a8bcd9;

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;

    &.open {
      background: var(--scr-crit, #ff6b6b);
    }
    &.half_open {
      background: var(--scr-warn, #fbbf24);
    }
  }
}
</style>
