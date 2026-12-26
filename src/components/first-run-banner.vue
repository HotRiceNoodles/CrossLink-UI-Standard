<template>
  <div v-if="show" class="first-run-banner">
    <a-alert type="warning" closable @close="dismissed = true">
      {{ t('firstRun.incompleteBanner', { items: missingText }) }}
      <a-button type="text" size="small" @click="openWizard">
        {{ t('firstRun.continueSetup') }}
      </a-button>
    </a-alert>
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  SETUP_REOPEN_EVENT,
  useFirstRunSetup,
  type BasicItem,
} from '@/composables/use-first-run-setup'
import { useUserStore } from '@/store'

/**
 * 基础设定（统计时区、结算币种）还没配完时的提醒。
 * 配好即消失；期间用户关闭向导只会让它暂不自动弹出，这条提醒一直保留。
 * 仪表盘和企业版全局总览共用。
 */
const { t, locale } = useI18n()
const userStore = useUserStore()
const { missingBasics, loadFirstRunState } = useFirstRunSetup()

// 关掉只是本次不再显示；重新进入页面会再提醒
const dismissed = ref(false)

// 两个写接口都需要 system:update，没有权限的用户给了入口也只会失败
const show = computed(
  () =>
    missingBasics.value.length > 0 && !dismissed.value && userStore.hasPermission('system:update'),
)

const ITEM_LABEL: Record<BasicItem, string> = {
  currency: 'firstRun.currencyLabel',
  timezone: 'setup.timezoneLabel',
}

const missingText = computed(() => {
  const labels = missingBasics.value.map((item) => t(ITEM_LABEL[item]))
  return formatList(labels, locale.value)
})

// Intl.ListFormat 在浏览器里普遍可用，但不在项目 TS lib 的类型里：
// 与 timezone.ts 访问 Intl.supportedValuesOf 的做法一致，按结构取用。
interface ListFormatter {
  format(items: string[]): string
}
type ListFormatConstructor = new (
  locale: string,
  options: { type: string; style: string },
) => ListFormatter

/** 「结算币种和统计时区」/「currency and timezone」；环境不支持时退回逗号。 */
function formatList(labels: string[], lang: string): string {
  const ListFormat = (Intl as unknown as { ListFormat?: ListFormatConstructor }).ListFormat
  if (!ListFormat) return labels.join(', ')
  try {
    return new ListFormat(lang, { type: 'conjunction', style: 'long' }).format(labels)
  } catch {
    return labels.join(', ')
  }
}

function openWizard() {
  window.dispatchEvent(new CustomEvent(SETUP_REOPEN_EVENT))
}

// 宿主页被 keep-alive 缓存：首次挂载和每次切回来都重新确认状态
onMounted(loadFirstRunState)
onActivated(loadFirstRunState)
</script>

<style scoped lang="less">
.first-run-banner {
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
}
</style>
