<template>
  <div>
    <div class="scr-m-stats">
      <div>
        <b>{{ compactTokens(team.total_tokens) }}</b>
        <span>{{ t('screen.kpi.tokens') }}</span>
      </div>
      <div>
        <b>{{ compactCost(team.total_cost) }}</b>
        <span>{{ t('screen.kpi.cost') }}</span>
      </div>
      <div>
        <b>{{ compactNumber(team.total_requests) }}</b>
        <span>{{ t('screen.kpi.requests') }}</span>
      </div>
    </div>
    <div v-if="team.team_id !== 0" class="scr-m-chart">
      <Chart :option="option" width="100%" height="100%" />
    </div>
    <div class="scr-m-note">
      {{ team.team_id === 0 ? t('screen.detail.defaultGroupNote') : t('screen.detail.teamNote') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '@/components/chart/index.vue'
import { usageApi } from '@/api/usage'
import { compactNumber, compactTokens, compactCost } from '../../theme/screen-palette'
import { buildAreaOption, type AreaPoint } from '../../theme/area-option'
import type { TeamStat } from '@/types'

const props = defineProps<{ team: TeamStat }>()

const { t } = useI18n()
const points = ref<AreaPoint[]>([])
const option = computed(() => buildAreaOption(points.value, '#22d3ee', (v) => compactTokens(v)))

// 按团队过滤的 30 天 Token 趋势(真实数据);默认分组(team_id=0)无对应过滤口径,不展示图表
onMounted(async () => {
  if (props.team.team_id === 0) return
  try {
    const res = await usageApi.daily({ days: 30, team_id: props.team.team_id })
    points.value = (res.data ?? []).map((d) => ({ date: d.date, value: d.tokens }))
  } catch {
    points.value = []
  }
})
</script>
