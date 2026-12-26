<template>
  <div class="page-wrapper">
    <header class="top-bar">
      <button class="brand" type="button" @click="router.push('/')">
        <svg class="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
          <rect x="3" y="3" width="11" height="11" rx="2" fill="#55c57a" />
          <rect x="14" y="6" width="11" height="11" rx="2" fill="#6c7ce7" />
          <rect x="7" y="14" width="11" height="11" rx="2" fill="#f4c15d" />
          <rect x="15" y="15" width="8" height="8" rx="1.5" fill="#ef6f7b" />
        </svg>
        <span>社会工作学习平台</span>
      </button>
      <div class="user-info">
        <span>{{ authStore.user?.nickname || authStore.user?.username }}</span>
        <button type="button" class="btn-outline" @click="logout">退出登录</button>
      </div>
    </header>

    <main class="content">
      <div class="page-heading">
        <p>我的课程</p>
        <h1>选择学习课程</h1>
        <span>进入课程后，可阅读原书、查看重点导图并记录学习笔记。</span>
      </div>

      <div v-if="loading" class="state-card">正在加载课程...</div>
      <div v-else-if="errorMessage" class="state-card error-state">
        <p>{{ errorMessage }}</p>
        <button type="button" @click="loadCourses">重新加载</button>
      </div>
      <div v-else class="course-grid">
        <article
          v-for="(course, index) in courses"
          :key="course.id"
          class="course-card"
          :class="`theme-${index + 1}`"
          tabindex="0"
          @click="enterCourse(course.id)"
          @keydown.enter="enterCourse(course.id)"
        >
          <div class="course-visual" aria-hidden="true">
            <svg v-if="index === 0" viewBox="0 0 64 64">
              <path d="M12 10h29a7 7 0 0 1 7 7v37H19a7 7 0 0 1-7-7V10Z" />
              <path d="M19 46h29M23 20h16M23 28h16M23 36h10" />
            </svg>
            <svg v-else viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="21" />
              <circle cx="32" cy="32" r="5" />
              <path d="M32 11v16M32 37v16M11 32h16M37 32h16M17 17l11 11M36 36l11 11M47 17 36 28M28 36 17 47" />
            </svg>
          </div>
          <div class="course-copy">
            <span class="course-kind">{{ index === 0 ? '实务方法' : '理论基础' }}</span>
            <h2>{{ course.title }}</h2>
            <p>{{ course.description }}</p>
          </div>
          <footer>
            <span>{{ course.chapter_count }} 个章节</span>
            <button type="button" @click.stop="enterCourse(course.id)">
              开始学习
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </footer>
        </article>
      </div>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import api from '../../utils/api'

const router = useRouter()
const authStore = useAuthStore()
const courses = ref([])
const loading = ref(true)
const errorMessage = ref('')

onMounted(loadCourses)

async function loadCourses() {
  loading.value = true
  errorMessage.value = ''
  try {
    const { data } = await api.get('/api/courses')
    courses.value = data
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '课程加载失败，请稍后重试。'
  } finally {
    loading.value = false
  }
}

function enterCourse(courseId) { router.push(`/course/${courseId}/chapters`) }
function logout() { authStore.logout(); router.push('/login') }
</script>

<style scoped>
.page-wrapper { min-height: 100vh; background: #f4f6fa; color: #242936; }
.top-bar { position: sticky; top: 0; z-index: 10; display: flex; min-height: 64px; align-items: center; justify-content: space-between; padding: 0 32px; border-bottom: 1px solid #e7eaf0; background: rgba(255,255,255,.96); box-shadow: 0 2px 12px rgba(37,45,65,.05); }
.brand { display: inline-flex; align-items: center; gap: 10px; padding: 8px 0; border: 0; background: transparent; color: #222733; font-size: 18px; font-weight: 700; cursor: pointer; }
.brand-mark { width: 24px; height: 24px; }
.user-info { display: flex; align-items: center; gap: 14px; color: #626a78; font-size: 14px; }
.btn-outline { padding: 7px 16px; border: 1px solid #d9dde5; border-radius: 8px; background: #fff; color: #363c49; cursor: pointer; }
.content { width: min(1060px, calc(100% - 40px)); margin: 0 auto; padding: clamp(46px, 7vw, 82px) 0 60px; }
.page-heading { margin-bottom: 30px; }
.page-heading p { margin-bottom: 7px; color: #6372df; font-size: 13px; font-weight: 700; letter-spacing: .12em; }
.page-heading h1 { margin: 0 0 10px; font-size: clamp(25px, 3vw, 34px); }
.page-heading span { color: #7b8290; font-size: 14px; }
.course-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.course-card { display: grid; min-height: 338px; grid-template-columns: 92px 1fr; gap: 24px; padding: 30px; overflow: hidden; border: 1px solid #e5e8ef; border-radius: 18px; background: #fff; box-shadow: 0 12px 30px rgba(39,48,70,.07); cursor: pointer; transition: transform .2s, box-shadow .2s, border-color .2s; }
.course-card:hover, .course-card:focus-visible { transform: translateY(-4px); border-color: #cfd5f7; box-shadow: 0 18px 40px rgba(39,48,70,.12); outline: none; }
.course-visual { display: grid; width: 86px; height: 86px; place-items: center; border-radius: 22px; background: #eef1ff; color: #6674df; }
.course-visual svg { width: 48px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.theme-2 .course-visual { background: #fff1e9; color: #e57b4c; }
.course-copy { min-width: 0; }
.course-kind { display: inline-block; margin: 4px 0 11px; color: #6674df; font-size: 12px; font-weight: 700; }
.theme-2 .course-kind { color: #d36e43; }
.course-copy h2 { margin: 0 0 12px; font-size: 23px; }
.course-copy p { margin: 0; color: #69717f; font-size: 14px; line-height: 1.75; }
.course-card footer { display: flex; grid-column: 1 / -1; align-self: end; align-items: center; justify-content: space-between; padding-top: 20px; border-top: 1px solid #edf0f4; color: #89909d; font-size: 13px; }
.course-card footer button { display: inline-flex; align-items: center; gap: 6px; padding: 10px 17px; border: 0; border-radius: 9px; background: #6574e8; color: #fff; cursor: pointer; }
.theme-2 footer button { background: #dc774e; }
.course-card footer svg { width: 15px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.state-card { padding: 64px 24px; border: 1px solid #e5e8ef; border-radius: 16px; background: #fff; color: #747b89; text-align: center; }
.error-state p { margin-bottom: 16px; color: #b54747; }
.error-state button { padding: 9px 17px; border: 0; border-radius: 8px; background: #6574e8; color: #fff; cursor: pointer; }
@media (max-width: 760px) { .top-bar { min-height: 58px; padding: 0 16px; } .brand { font-size: 16px; } .user-info > span { display: none; } .content { width: calc(100% - 24px); padding-top: 34px; } .course-grid { grid-template-columns: 1fr; } }
@media (max-width: 430px) { .course-card { min-height: 0; grid-template-columns: 64px 1fr; gap: 16px; padding: 22px 18px; } .course-visual { width: 62px; height: 62px; border-radius: 16px; } .course-visual svg { width: 36px; } .course-copy h2 { font-size: 20px; } }
</style>
