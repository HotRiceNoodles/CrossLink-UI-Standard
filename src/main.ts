import { createApp } from 'vue'
import ArcoVue from '@arco-design/web-vue'
import '@arco-design/web-vue/dist/arco.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import router from './router'
import { installHead } from '@/utils/head'
import { clearPrerenderedMarkerAfterFirstNavigation } from '@/composables/use-entrance'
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
// Arco's icon components are all defineComponent({ name: 'Icon…' }) (Arco's own install
// registers them the same way); the guard only satisfies the optional `name` in the type.
icons.forEach((icon) => {
  if (icon.name) app.component(icon.name, icon)
})
app.use(i18n)
app.use(router)
installHead(router)
app.use(store)
app.use(globalComponents)

installRouterPlugin(router)

app.mount('#app')

clearPrerenderedMarkerAfterFirstNavigation(router)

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
