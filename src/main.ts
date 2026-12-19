import { createApp } from 'vue'
import ArcoVue from '@arco-design/web-vue'
import '@arco-design/web-vue/dist/arco.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import router from './router'
import { installHead } from '@/utils/head'
import store from './store'
import i18n from './locale'
import globalComponents from './components'
import './api/interceptor'
import '@/assets/style/tokens.less'
import '@/assets/style/global.less'
import App from './App.vue'
import { logger } from '@/logger'
import { installVueErrorPlugin } from '@/logger/plugins/vue-error'
import { installRouterPlugin } from '@/logger/plugins/router'
import type { LogEntry } from '@/logger/types'
import {
  IconMenuFold,
  IconMenuUnfold,
  IconLanguage,
  IconDown,
  IconLock,
  IconExport,
  IconPlus,
  IconRefresh,
  IconMore,
  IconEdit,
  IconDelete,
  IconEye,
  IconFilter,
  IconLink,
  IconCode,
  IconStorage,
  IconSend,
  IconUser,
  IconSettings,
  IconSafe,
  IconUp,
  IconFile,
  IconCopy,
  IconBarChart,
  IconSwap,
  IconThunderbolt,
  IconSync,
  IconCheckCircleFill,
  IconCloseCircleFill,
  IconDashboard,
  IconMindMapping,
  IconTool,
  IconUserGroup,
  IconNav,
  IconPublic,
  IconUpload,
  IconRobot,
  IconMessage,
  IconPause,
  IconExclamationCircle,
  IconLoading,
  IconRight,
  IconLeft,
  IconDownload,
  IconImage,
  IconList,
  IconNotification,
  IconBug,
  IconLayers,
  IconClockCircle,
  IconCommon,
  IconCalendar,
  IconIdcard,
} from '@arco-design/web-vue/es/icon'

const icons = [
  IconMenuFold,
  IconMenuUnfold,
  IconLanguage,
  IconDown,
  IconLock,
  IconExport,
  IconPlus,
  IconRefresh,
  IconMore,
  IconEdit,
  IconDelete,
  IconEye,
  IconFilter,
  IconLink,
  IconCode,
  IconStorage,
  IconSend,
  IconUser,
  IconSettings,
  IconSafe,
  IconUp,
  IconFile,
  IconCopy,
  IconBarChart,
  IconSwap,
  IconThunderbolt,
  IconSync,
  IconCheckCircleFill,
  IconCloseCircleFill,
  IconDashboard,
  IconMindMapping,
  IconTool,
  IconUserGroup,
  IconNav,
  IconPublic,
  IconUpload,
  IconRobot,
  IconMessage,
  IconPause,
  IconExclamationCircle,
  IconLoading,
  IconRight,
  IconLeft,
  IconDownload,
  IconImage,
  IconList,
  IconNotification,
  IconBug,
  IconLayers,
  IconClockCircle,
  IconCommon,
  IconCalendar,
  IconIdcard,
]

logger.setLevel(import.meta.env.DEV ? 'debug' : 'warn')

const app = createApp(App)

installVueErrorPlugin(app)

app.use(ArcoVue)
icons.forEach((icon) => app.component(icon.name, icon))
app.use(i18n)
app.use(router)
installHead(router)
app.use(store)
app.use(globalComponents)

installRouterPlugin(router)

app.mount('#app')

// A prerendered snapshot flags its <body> (scripts/prerender.mjs), and the two
// public pages clear the flag in useEntrance() when they mount without
// replaying the entrance animation. When the router lands elsewhere instead —
// a signed-in user opening the /login snapshot is redirected before that page
// mounts — nothing would clear it, and the animation would stay off for the
// rest of the session. Checked by route name after the initial navigation so
// it cannot race the first render of a public page.
router.isReady().then(() => {
  const name = router.currentRoute.value.name
  if (name !== 'home' && name !== 'login') {
    document.body.removeAttribute('data-prerendered')
  }
})

if (typeof window !== 'undefined' && import.meta.env.DEV) {
  window.__logs__ = {
    list: () => logger.getBuffer(),
    errors: () => logger.getBuffer().filter((e: LogEntry) => e.level === 'error'),
    clear: () => {
      logger.clear()
    },
    export: () => {
      logger.export()
    },
  }
}
