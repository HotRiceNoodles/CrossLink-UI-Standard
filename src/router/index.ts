import { createRouter, createWebHistory } from 'vue-router'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import appRoutes from './routes'
import { REDIRECT_MAIN, NOT_FOUND_ROUTE } from './routes/base'
import createRouteGuard from './guard/userLoginInfo'

NProgress.configure({ showSpinner: false })

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/login/index.vue'),
      meta: {
        requiresAuth: false,
        head: {
          title: 'login.meta.title',
          description: 'login.meta.description',
          canonicalPath: '/login/',
        },
      },
    },
    // 大屏:全屏路由(不走 default-layout 侧边栏),入口菜单见 modules/screen.ts
    {
      path: '/screen',
      name: 'screen',
      component: () => import('@/views/screen/index.vue'),
      meta: { requiresAuth: true, requiredPermission: 'usage:list' },
    },
    {
      path: '/home',
      name: 'home',
      component: () => import('@/views/home/index.vue'),
      meta: {
        requiresAuth: false,
        head: {
          title: 'home.meta.title',
          description: 'home.meta.description',
          canonicalPath: '/home/',
        },
      },
    },
    ...appRoutes,
    REDIRECT_MAIN,
    NOT_FOUND_ROUTE,
  ],
  scrollBehavior: () => ({ left: 0, top: 0 }),
})

router.beforeEach(() => {
  NProgress.start()
})

router.afterEach(() => {
  NProgress.done()
})

createRouteGuard(router)

export default router
