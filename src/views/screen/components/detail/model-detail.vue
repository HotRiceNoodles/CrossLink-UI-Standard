<template>
  <div>
    <div class="scr-m-stats">
      <div>
        <b>{{ compactNumber(model.count) }}</b>
        <span>{{ t('screen.detail.calls') }} · {{ pct }}%</span>
      </div>
      <div>
        <b>{{ compactTokens(model.tokens) }}</b>
        <span>{{ t('screen.kpi.tokens') }}</span>
      </div>
      <div>
        <b>{{ compactCost(model.cost) }}</b>
        <span>{{ t('screen.kpi.cost') }}</span>
      </div>
    </div>
    <div class="scr-m-chart">
      <Chart :option="option" width="100%" height="100%" />
    </div>
    <div class="scr-m-note">
      {{ loading ? t('screen.network.loading') : t('screen.detail.modelNote') }}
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
import type { ModelDistribution } from '@/types'

const props = defineProps<{ model: ModelDistribution; pct: number }>()

const { t } = useI18n()
const loading = ref(true)
const points = ref<AreaPoint[]>([])
const option = computed(() => buildAreaOption(points.value, '#4c9aff', (v) => compactNumber(v)))

// 按模型过滤的 30 天请求量(真实数据,按需拉取)
onMounted(async () => {
  try {
    const res = await usageApi.daily({ days: 30, model: props.model.model })
    points.value = (res.data ?? []).map((d) => ({ date: d.date, value: d.count }))
  } catch {
    points.value = []
  } finally {
    loading.value = false
  }
})
</script>
