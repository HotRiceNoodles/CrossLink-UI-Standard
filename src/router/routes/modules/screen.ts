import type { RouteRecordRaw } from 'vue-router'

/**
 * 大屏入口 —— 侧边栏菜单项,跳转到全屏 /screen 路由。
 * 实际页面在顶层路由注册(router/index.ts),不挂在 default-layout 下。
 */
const route: RouteRecordRaw = {
  path: 'screen-entry',
  name: 'screenEntry',
  redirect: '/screen',
  meta: {
    menuKey: 'screen',
    icon: 'icon-computer',
    order: 90,
    requiredPermission: 'usage:list',
  },
}

export default route
