<template>
  <a-drawer
    :visible="visible"
    :width="960"
    :title="t('planPool.drawerTitle', [provider?.display_name || provider?.name || ''])"
    :footer="false"
    unmount-on-close
    @cancel="$emit('update:visible', false)"
  >
    <!-- 套餐池 = 计划配置 + 账号池:同一接入地址下多 Key 的档位调度 -->
    <PlanConfigCard :provider="provider" style="margin-bottom: 16px" @saved="$emit('changed')" />
    <AccountPoolPanel :visible="visible" :provider="provider" @models-synced="$emit('changed')" />
  </a-drawer>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Provider } from '@/types'
import PlanConfigCard from './plan-config-card.vue'
import AccountPoolPanel from './account-pool-panel.vue'

defineProps<{ visible: boolean; provider: Provider | null }>()
defineEmits<{
  'update:visible': [value: boolean]
  changed: []
}>()

const { t } = useI18n()
</script>
