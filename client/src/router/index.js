import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue')
  },
  // 用户端路由
  {
    path: '/',
    name: 'Courses',
    component: () => import('../views/student/Courses.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/course/:courseId/chapters',
    name: 'Chapters',
    component: () => import('../views/student/Chapters.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chapter/:chapterId',
    name: 'ChapterDetail',
    component: () => import('../views/student/ChapterDetail.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/practice/:chapterId',
    name: 'Practice',
    component: () => import('../views/student/Practice.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cases/:courseId',
    name: 'CaseAnalysis',
    component: () => import('../views/student/CaseAnalysis.vue'),
    meta: { requiresAuth: true }
  },
  // 管理员端路由
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: () => import('../views/admin/Dashboard.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/chapter/:chapterId',
    name: 'AdminChapterEdit',
    component: () => import('../views/admin/ChapterEdit.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/questions',
    name: 'AdminQuestions',
    component: () => import('../views/admin/Questions.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/cases',
    name: 'AdminCases',
    component: () => import('../views/admin/Cases.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/admin/users',
    name: 'AdminUsers',
    component: () => import('../views/admin/Users.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫
router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    next('/login')
  } else if (to.meta.requiresAdmin && authStore.user?.role !== 'admin') {
    next('/')
  } else if (to.path === '/login' && authStore.isLoggedIn) {
    next(authStore.user?.role === 'admin' ? '/admin' : '/')
  } else {
    next()
  }
})

export default router
