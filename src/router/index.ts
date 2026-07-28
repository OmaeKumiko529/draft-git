import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/project' },
  {
    path: '/project',
    name: 'ProjectManager',
    component: () => import('@/components/ProjectManager.vue'),
  },
  {
    path: '/workspace',
    name: 'Workspace',
    component: () => import('@/WorkSpace.vue'),
  },
  {
    path: '/test/tokenizer',
    name: 'TokenizerTest',
    component: () => import('@/test/TokenizerTest.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router

