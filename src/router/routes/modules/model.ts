import type { RouteRecordRaw } from 'vue-router'

// 模型目录:平台/组织对模型名的描述层(生命周期/显示名/标签),叠加在映射之上
const route: RouteRecordRaw = {
  path: 'model-catalog',
  name: 'modelCatalog',
  component: () => import('@/views/model/catalog.vue'),
  meta: {
    menuKey: 'modelCatalog',
    icon: 'icon-bookmark',
    order: 1.5,
    requiredPermission: 'model:list',
  },
}

export default route
