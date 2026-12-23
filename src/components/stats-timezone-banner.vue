<template>
  <div v-if="showBanner" class="stats-timezone-banner">
    <a-alert type="warning" closable @close="dismissed = true">
      {{ t('setup.timezoneBanner') }}
      <a-button type="text" size="small" @click="dialogVisible = true">
        {{ t('setup.timezoneBannerAction') }}
      </a-button>
    </a-alert>
  </div>
  <StatsTimezoneDialog v-model:visible="dialogVisible" @saved="emit('saved')" />
</template>

<script setup lang="ts">
import { computed, onActivated, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import StatsTimezoneDialog from '@/components/stats-timezone-dialog.vue'
import { useStatsTimezone } from '@/composables/use-stats-timezone'
import { useUserStore } from '@/store'

/**
 * 统计时区提醒：首装向导已结束（多半是跳过了），时区却从未配置。
 *
 * 统计时区只在首次安装时需要配置，之后不再修改，所以这里只在未配置时出现，
 * 配置成功即消失；界面上不提供「修改」入口。仪表盘和企业版全局总览共用。
 */
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const userStore = useUserStore()
const { timezoneState, loadTimezoneState } = useStatsTimezone()

const dialogVisible = ref(false)
// 关掉只是本次不再显示；重新进入页面会再提醒，直到配置好
const dismissed = ref(false)

const showBanner = computed(
  () =>
    timezoneState.value === 'unset' &&
    // 向导还没结束时由它负责时区，不重复提示
    !userStore.setupNeeded &&
    !dismissed.value &&
    userStore.hasPermission('system:update'),
)

// 两个宿主页都被 keep-alive 缓存：首次挂载和每次切回来都重新确认状态
onMounted(loadTimezoneState)
onActivated(loadTimezoneState)
</script>

<style scoped lang="less">
.stats-timezone-banner {
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
}
</style>
