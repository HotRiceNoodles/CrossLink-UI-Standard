<template>
  <section class="screen-frame">
    <div class="screen-fhead">
      <span class="cube" />
      <h2>{{ t('screen.teams.title') }}</h2>
      <span class="sub">{{ t('screen.teams.today') }}</span>
    </div>
    <div class="screen-fbody tlist">
      <div v-for="tm in rows" :key="tm.team_id" class="trow" @click="openDetail(tm)">
        <div class="tr1">
          <span class="tn">{{ teamLabel(tm.team_id, tm.team_name) }}</span>
          <span class="tv">
            <b>{{ compactTokens(tm.total_tokens) }}</b>
            · {{ compactCost(tm.total_cost) }} · {{ compactNumber(tm.total_requests)
            }}{{ t('screen.kpi.unitTimes') }}
          </span>
        </div>
        <div class="tr2">
          <div class="bar">
            <i :style="{ width: `${Math.min(100, tm.share)}%`, background: barColor(tm.share) }" />
          </div>
          <span class="bp" :class="{ over: tm.share >= 100 }">{{ tm.share }}%</span>
        </div>
      </div>
      <div v-if="!rows.length" class="empty">{{ t('screen.teams.empty') }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { asTeams } from '../data/sources'
import { SCREEN_COLORS, compactNumber, compactTokens, compactCost } from '../theme/screen-palette'

const { t } = useI18n()
const openModal = inject<(type: string, arg: unknown) => void>('screenModal')
function openDetail(tm: (typeof rows.value)[number]) {
  openModal?.('team', tm)
}
const screenData =
  inject<ReturnType<typeof import('../composables/use-screen-data').useScreenData>>('screenData')

const rows = computed(() => {
  const raw = asTeams(screenData?.store.team1d.data) ?? []
  const max = Math.max(...raw.map((r) => r.total_tokens), 1)
  return raw.slice(0, 5).map((r) => ({ ...r, share: Math.round((r.total_tokens / max) * 100) }))
})

// 未分组桶:后端契约 team_id=0 + 空 name,按 id 判(display_name 可为空串,不能按名字判)
function teamLabel(id: number, name: string) {
  return id === 0 ? t('screen.teams.defaultGroup') : name
}

// 无预算接口:条形表达相对占比;≥100% 不会出现在该口径下,保留样式以防未来接预算数据
function barColor(share: number) {
  if (share >= 90) return SCREEN_COLORS.crit
  if (share >= 75) return SCREEN_COLORS.warn
  return SCREEN_COLORS.cyan
}
</script>

<style lang="less" scoped>
.tlist {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}

.trow {
  cursor: pointer;
  padding: 4px 8px;

  .tr1 {
    display: flex;
    align-items: baseline;
    gap: 8px;

    .tn {
      font-size: 12.5px;
      font-weight: 600;
      white-space: nowrap;
    }
    .tv {
      margin-inline-start: auto;
      font-size: 12px;
      color: var(--scr-ink-2);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;

      b {
        color: var(--scr-ink-1);
      }
    }
  }
  .tr2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 3px;

    .bar {
      flex: 1;
      height: 5px;
      border-radius: 3px;
      background: rgba(120, 175, 255, 0.1);
      overflow: hidden;

      i {
        display: block;
        height: 100%;
        border-radius: 3px;
      }
    }
    .bp {
      font-size: 10.5px;
      color: var(--scr-ink-3);
      font-variant-numeric: tabular-nums;
      width: 34px;
      text-align: end;

      &.over {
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
</style>
