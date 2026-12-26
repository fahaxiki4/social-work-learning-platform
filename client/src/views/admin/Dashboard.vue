<template>
  <div class="admin-wrapper">
    <aside class="sidebar">
      <h2>🔧 管理后台</h2>
      <nav>
        <a class="nav-item active">📚 课程/章节管理</a>
        <a class="nav-item" @click="$router.push('/admin/questions')">📝 题库管理</a>
        <a class="nav-item" @click="$router.push('/admin/cases')">📋 案例分析管理</a>
        <a class="nav-item" @click="$router.push('/admin/users')">👤 用户管理</a>
        <a class="nav-item logout" @click="logout">退出登录</a>
      </nav>
    </aside>
    <main class="admin-content">
      <h2>课程与章节管理</h2>
      <div v-for="course in courses" :key="course.id" class="course-section">
        <h3>{{ course.cover_icon }} {{ course.title }}</h3>
        <div class="chapter-grid">
          <div v-for="ch in courseChapters[course.id]" :key="ch.id" class="chapter-card"
            @click="$router.push(`/admin/chapter/${ch.id}`)">
            <span class="ch-order">第{{ ch.chapter_order }}章</span>
            <span class="ch-title">{{ ch.title }}</span>
            <span class="ch-edit">编辑 →</span>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import api from '../../utils/api'

const router = useRouter()
const authStore = useAuthStore()
const courses = ref([])
const courseChapters = ref({})

onMounted(async () => {
  const { data } = await api.get('/api/courses')
  courses.value = data
  for (const course of data) {
    const res = await api.get(`/api/chapters/course/${course.id}`)
    courseChapters.value[course.id] = res.data
  }
})

function logout() {
  authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.admin-wrapper { display: flex; min-height: 100vh; }
.sidebar { width: 240px; background: #1a1a2e; color: white; padding: 24px 16px; }
.sidebar h2 { font-size: 18px; margin-bottom: 32px; padding-left: 8px; }
.nav-item { display: block; padding: 12px 16px; border-radius: 8px; cursor: pointer; margin-bottom: 4px; color: #ccc; font-size: 14px; }
.nav-item:hover, .nav-item.active { background: #16213e; color: white; }
.nav-item.logout { margin-top: 40px; color: #e74c3c; }
.admin-content { flex: 1; padding: 32px; background: #f5f7fa; }
.admin-content h2 { margin-bottom: 24px; }
.course-section { margin-bottom: 32px; }
.course-section h3 { margin-bottom: 16px; font-size: 18px; }
.chapter-grid { display: flex; flex-direction: column; gap: 8px; }
.chapter-card {
  display: flex; align-items: center; gap: 12px; padding: 14px 20px;
  background: white; border-radius: 8px; cursor: pointer; transition: all 0.2s;
}
.chapter-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
.ch-order { background: #667eea; color: white; padding: 2px 10px; border-radius: 12px; font-size: 12px; }
.ch-title { flex: 1; font-size: 15px; }
.ch-edit { color: #667eea; font-size: 13px; }
</style>
