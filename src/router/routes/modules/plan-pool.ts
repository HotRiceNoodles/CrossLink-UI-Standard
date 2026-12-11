import type { RouteRecordRaw } from 'vue-router'

// 套餐池:一个供应商挂多账号按套餐档位路由(与供应商接入分属两个入口——业务逻辑不同)
const route: RouteRecordRaw = {
  path: 'plan-pool',
  name: 'planPool',
  component: () => import('@/views/plan-pool/index.vue'),
  meta: {
    menuKey: 'planPool',
    icon: 'icon-apps',
    order: 2,
    requiredPermission: 'provider:list',
  },
}

export default route
