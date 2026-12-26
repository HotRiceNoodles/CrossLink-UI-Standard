<template>
  <div class="layout">
    <!-- Desktop: inline sidebar -->
    <sidebar
      v-if="device === 'desktop'"
      :menu-collapse="menuCollapse"
      :menu-routes="menuRoutes"
      :footer-routes="footerRoutes"
      :selected-keys="selectedKeys"
      :open-keys="openKeys"
      @menu-item-click="onMenuItemClick"
      @sub-menu-click="onSubMenuClick"
      @version-tap="onVersionTap"
    />

    <!-- Mobile: drawer sidebar -->
    <a-drawer
      v-else
      :visible="!menuCollapse"
      placement="left"
      :width="240"
      :footer="false"
      :header="false"
      :closable="false"
      @cancel="appStore.toggleMenuCollapse()"
    >
      <sidebar
        :menu-collapse="false"
        :menu-routes="menuRoutes"
        :footer-routes="footerRoutes"
        :selected-keys="selectedKeys"
        :open-keys="openKeys"
        @menu-item-click="onMobileMenuItemClick"
        @sub-menu-click="onSubMenuClick"
        @version-tap="onVersionTap"
      />
    </a-drawer>

    <div class="layout-main" :class="{ 'sider-collapsed': menuCollapse && device === 'desktop' }">
      <navbar
        :menu-collapse="menuCollapse"
        :current-locale="currentLocale"
        @language-change="onLanguageChange"
        @profile="profileVisible = true"
        @change-password="passwordVisible = true"
        @logout="handleLogout"
      />

      <main class="layout-content">
        <router-view v-slot="{ Component }">
          <transition name="route-fade" mode="out-in">
            <keep-alive :include="['Dashboard', 'GlobalDashboard']">
              <component :is="Component" />
            </keep-alive>
          </transition>
        </router-view>
      </main>
    </div>

    <change-password-modal v-model:visible="passwordVisible" />
    <profile-modal v-model:visible="profileVisible" />

    <!-- 首装向导：基础设定（保存后不可修改）→ 接入供应商 → 完成。
         首装、或还没有供应商时自动弹；也可经 'reopen-system-setup' / 'reopen-onboarding' 事件重开 -->
    <first-run-wizard v-model:visible="showFirstRun" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useBreakpoints } from '@vueuse/core'
import { useAppStore, useUserStore } from '@/store'
import { useMenuVisibility } from '@/hooks/menu-visibility'
import { changeLanguage, getCurrentLocale } from '@/locale'
import ChangePasswordModal from './components/change-password-modal.vue'
import ProfileModal from './components/profile-modal.vue'
import FirstRunWizard from '@/components/first-run-wizard.vue'
import { authApi } from '@/api/auth'
import { providerApi } from '@/api/provider'
import { ONBOARDING_DONE_KEY, ONBOARDING_EVENT } from '@/composables/use-onboarding-wizard'
import { SETUP_REOPEN_EVENT, useFirstRunSetup } from '@/composables/use-first-run-setup'
import { Message, Modal } from '@arco-design/web-vue'
import Sidebar from './components/sidebar.vue'
import Navbar from './components/navbar.vue'

let devLogsAdded = false

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const { isVisible } = useMenuVisibility()
const { t } = useI18n()

const currentLocale = ref(getCurrentLocale())

// 首装向导显隐
const showFirstRun = ref(false)
const { basicsSettled, loadFirstRunState, isDismissed, canOnboardProviders } = useFirstRunSetup()

/**
 * 自动弹出，两种情况：
 * - 首装：后端 setup_needed（没有向导记录，也没有供应商）。向导从基础设定开始。
 * - 还没有供应商、且接入向导没被处理过：向导直接落到接入供应商那一步。
 *
 * 基础设定没配完时不走第二条自动弹——那时向导会停在第一步，改由提醒条引导。
 * 触发判定失败一律静默：不该因为判定出错打扰用户。
 */
async function maybeShowFirstRun() {
  // 本次会话里用户已经关掉过（基础设定没保存）
  if (isDismissed()) return
  if (userStore.setupNeeded) {
    // 基础设定的两个写接口都需要 system:update；没有权限的用户只能等管理员来配
    if (userStore.hasPermission('system:update')) showFirstRun.value = true
    return
  }
  if (localStorage.getItem(ONBOARDING_DONE_KEY)) return
  if (!canOnboardProviders.value) return
  await loadFirstRunState()
  if (!basicsSettled.value) return
  try {
    const res = await providerApi.list()
    if ((res.data || []).length === 0) showFirstRun.value = true
  } catch {
    // 静默
  }
}

// 顶栏按钮、仪表盘提示条、设置页等都通过这两个事件打开向导；
// 落在哪一步由向导自己按状态决定。
function reopenFirstRun() {
  showFirstRun.value = true
}

const menuCollapse = computed(() => appStore.menuCollapse)
const device = computed(() => appStore.device)
const passwordVisible = ref(false)
const profileVisible = ref(false)

const breakpoints = useBreakpoints({ mobile: 768 })
const isMobile = breakpoints.smaller('mobile')

watch(
  isMobile,
  (mobile) => {
    appStore.device = mobile ? 'mobile' : 'desktop'
    if (mobile) appStore.menuCollapse = true
  },
  { immediate: true },
)

const menuRoutes = computed(() => {
  const activeParent = route.matched.find((m) => m.name === 'orgRoot' || m.name === 'default')
  const children = (activeParent?.children || []) as RouteRecordRaw[]
  const isDefaultRoute = activeParent?.name === 'default'
  // Enterprise admin on default route sees only admin modules (overview, organizations)
  const isAdminMode = isDefaultRoute && userStore.isEnterprise && userStore.isPlatformAdmin

  return children.filter((r) => {
    // Footer-positioned routes are excluded from the main menu
    if (r.meta?.sidebarFooter) return false

    // Tier + permission gate (shared with sub-menu children in sidebar)
    if (!isVisible(r)) return false

    // Platform admin check on individual routes
    const requiresAdmin = !!r.meta?.requiresPlatformAdmin
    if (requiresAdmin && !userStore.isPlatformAdmin) return false

    // In admin mode (enterprise admin on default route): only show admin modules
    // In feature mode: hide admin modules
    if (isAdminMode) {
      return requiresAdmin
    } else {
      return !requiresAdmin
    }
  })
})

// Footer routes — always visible regardless of admin/feature mode
const footerRoutes = computed(() => {
  const activeParent = route.matched.find((m) => m.name === 'orgRoot' || m.name === 'default')
  const children = (activeParent?.children || []) as RouteRecordRaw[]
  return children
    .filter((r) => !!r.meta?.sidebarFooter)
    .filter((r) => isVisible(r))
    .sort((a, b) => ((a.meta?.order as number) ?? 999) - ((b.meta?.order as number) ?? 999))
})

const selectedKeys = computed(() => {
  return [route.name as string]
})

const openKeys = ref<string[]>([])

function onSubMenuClick(key: string) {
  const idx = openKeys.value.indexOf(key)
  if (idx >= 0) {
    openKeys.value.splice(idx, 1)
  } else {
    openKeys.value.push(key)
  }
}

watch(
  () => route.name,
  () => {
    if (menuCollapse.value) {
      openKeys.value = []
      return
    }
    const matched = (menuRoutes.value as RouteRecordRaw[])
      .filter((r) => r.children?.some((c: RouteRecordRaw) => c.name === route.name))
      .map((r) => r.name as string)
    if (matched.length && !matched.every((k) => openKeys.value.includes(k))) {
      openKeys.value = matched
    }
  },
  { immediate: true },
)

watch(menuCollapse, (val) => {
  if (val) openKeys.value = []
})

function onMenuItemClick(key: string) {
  router.push({ name: key })
}

function onMobileMenuItemClick(key: string) {
  router.push({ name: key })
  appStore.menuCollapse = true
}

function onLanguageChange(lang: string) {
  changeLanguage(lang)
  currentLocale.value = lang
}

async function handleLogout() {
  Modal.confirm({
    title: t('login.logoutConfirm'),
    content: t('login.logoutContent'),
    okText: t('login.logoutOk'),
    cancelText: t('common.cancel'),
    onOk: async () => {
      try {
        await authApi.logout()
      } catch {
        // ignore
      }
      userStore.logout()
      router.push({ name: 'login' })
      Message.success(t('login.loggedOut'))
    },
  })
}

onMounted(() => {
  maybeShowFirstRun()
  window.addEventListener(ONBOARDING_EVENT, reopenFirstRun)
  window.addEventListener(SETUP_REOPEN_EVENT, reopenFirstRun)
})

onBeforeUnmount(() => {
  window.removeEventListener(ONBOARDING_EVENT, reopenFirstRun)
  window.removeEventListener(SETUP_REOPEN_EVENT, reopenFirstRun)
})

const tapCount = ref(0)
let tapTimer: ReturnType<typeof setTimeout> | null = null

function onVersionTap() {
  tapCount.value++
  if (tapTimer) clearTimeout(tapTimer)
  tapTimer = setTimeout(() => {
    tapCount.value = 0
  }, 1500)

  if (tapCount.value >= 5) {
    tapCount.value = 0
    if (devLogsAdded) {
      router.push('/dev/logs')
      return
    }
    router.addRoute('default', {
      path: 'dev/logs',
      name: 'DevLogs',
      component: () => import('@/logger/views/log-viewer.vue'),
    })
    devLogsAdded = true
    router.push('/dev/logs')
  }
}
</script>

<style scoped lang="less">
.layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.layout-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.layout-content {
  flex: 1;
  padding: 20px;
  background: var(--color-fill-2);
  overflow: auto;
}
</style>
