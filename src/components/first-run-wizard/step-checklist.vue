<template>
  <div class="step-checklist">
    <p class="checklist-intro">{{ t('firstRun.doneSkippedIntro') }}</p>
    <h5 class="checklist-title">{{ t('firstRun.checklistTitle') }}</h5>
    <ul class="checklist">
      <!-- 有去向的行是按钮（键盘可达），没有去向的只展示状态 -->
      <li v-for="item in items" :key="item.key">
        <button v-if="item.route" type="button" class="checklist-row" @click="go(item.route)">
          <span class="item-label">{{ t(item.labelKey) }}</span>
          <a-tag v-if="item.status" :color="SEVERITY_COLOR[item.status.severity]" size="small">
            {{ statusText(item.status) }}
          </a-tag>
          <icon-right class="item-arrow" />
        </button>
        <div v-else class="checklist-row">
          <span class="item-label">{{ t(item.labelKey) }}</span>
          <a-tag v-if="item.status" :color="SEVERITY_COLOR[item.status.severity]" size="small">
            {{ statusText(item.status) }}
          </a-tag>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/store'
import { SETTINGS_TAB_EVENT } from '@/views/settings/config-registry'
import type { ReadinessCheck, ReadinessReport, ReadinessSeverity } from '@/types'

/**
 * 首装向导完成页：跳过了接入供应商时，列出之后可以随时修改的配置。
 * 配置体检报告里有对应检查的项顺带显示当前状态，其余只给入口。
 */
const props = defineProps<{ report: ReadinessReport | null }>()
const emit = defineEmits<{
  /** 用户点了某一项：父组件先关掉向导，再由这里跳转 */
  navigate: []
}>()

interface ChecklistRoute {
  name: string
  /** 设置页内的分区 */
  tab?: string
}

interface ChecklistItem {
  key: string
  labelKey: string
  /** 配置体检报告里的检查项，用来显示状态 */
  checkId?: string
  route?: ChecklistRoute
  /** 仅在支持该能力的版本显示 */
  proOnly?: boolean
}

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()

const SEVERITY_COLOR: Record<ReadinessSeverity, string> = {
  ok: 'green',
  info: 'arcoblue',
  warn: 'orangered',
  danger: 'red',
}

const CHECKLIST: ChecklistItem[] = [
  {
    key: 'keys',
    labelKey: 'firstRun.createKey',
    checkId: 'api_key_exists',
    route: { name: 'key' },
  },
  {
    key: 'providers',
    labelKey: 'firstRun.moreProviders',
    checkId: 'providers_configured',
    route: { name: 'provider' },
  },
  {
    key: 'baseUrl',
    labelKey: 'doctor.check.baseUrl.title',
    checkId: 'gateway_base_url',
    route: { name: 'settings', tab: 'config' },
  },
  { key: 'captcha', labelKey: 'firstRun.captcha', route: { name: 'settings', tab: 'config' } },
  {
    key: 'smtp',
    labelKey: 'doctor.check.smtp.title',
    checkId: 'smtp_configured',
    route: { name: 'settings', tab: 'config' },
    proOnly: true,
  },
  {
    key: 'encryption',
    labelKey: 'doctor.check.encryptionKey.title',
    // 主密钥由运维在安装期提供，界面里改不了：只显示状态
    checkId: 'encryption_key',
  },
]

const items = computed(() =>
  CHECKLIST.filter((item) => !item.proOnly || userStore.isProOrAbove).map((item) => ({
    ...item,
    status: props.report?.checks.find((c) => c.id === item.checkId),
  })),
)

function statusText(status: ReadinessCheck): string {
  return t(status.detail_key, status.detail_params ?? {})
}

async function go(route: ChecklistRoute) {
  emit('navigate')
  await router.push({ name: route.name })
  // 设置页挂载后才开始监听切分区的事件，所以要等导航完成
  if (route.tab && userStore.hasPermission('system:view')) {
    await nextTick()
    window.dispatchEvent(new CustomEvent(SETTINGS_TAB_EVENT, { detail: { tab: route.tab } }))
  }
}
</script>

<style scoped lang="less">
.checklist-intro {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--color-text-2);
}

.checklist-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-1);
}

.checklist {
  margin: 0;
  padding: 0;
  list-style: none;
}

.checklist-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 6px 8px;
  border: 0;
  border-bottom: 1px solid var(--color-border-1);
  background: none;
  text-align: start;
  font: inherit;
  color: var(--color-text-1);
}

button.checklist-row {
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover,
  &:focus-visible {
    background-color: var(--color-fill-2);
    outline: none;
  }
}

.item-label {
  flex: 1;
  min-width: 0;
  font-size: 13px;
}

.item-arrow {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--color-text-4);
}
</style>
