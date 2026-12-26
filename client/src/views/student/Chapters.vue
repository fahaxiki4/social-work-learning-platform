<template>
  <div class="page-wrapper">
    <header class="top-bar">
      <button class="brand" type="button" @click="router.push('/')">
        <svg class="brand-mark" viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="3" width="11" height="11" rx="2" fill="#55c57a"/><rect x="14" y="6" width="11" height="11" rx="2" fill="#6c7ce7"/><rect x="7" y="14" width="11" height="11" rx="2" fill="#f4c15d"/><rect x="15" y="15" width="8" height="8" rx="1.5" fill="#ef6f7b"/></svg>
        <span>社会工作学习平台</span>
      </button>
      <div class="user-info"><span>{{ authStore.user?.nickname || authStore.user?.username }}</span><button type="button" @click="logout">退出登录</button></div>
    </header>

    <main class="content">
      <button class="back-link" type="button" @click="router.push('/')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>返回课程选择
      </button>
      <div class="page-heading"><p>课程目录</p><h1>{{ courseName }}</h1><span>按章节循序学习，进入章节可切换原书与可复制文本。</span></div>
      <div v-if="loading" class="state-card">正在加载章节...</div>
      <div v-else-if="errorMessage" class="state-card error-state"><p>{{ errorMessage }}</p><button type="button" @click="loadData">重新加载</button></div>
      <ol v-else class="chapter-list">
        <li v-for="chapter in chapters" :key="chapter.id">
          <button type="button" @click="enterChapter(chapter.id)">
            <span class="chapter-order">{{ String(chapter.chapter_order).padStart(2, '0') }}</span>
            <span class="chapter-copy"><small>第 {{ chapter.chapter_order }} 章</small><strong>{{ chapter.title }}</strong></span>
            <span class="chapter-action">开始阅读<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></span>
          </button>
        </li>
      </ol>
      <div v-if="chapters.length" class="case-entry"><button type="button" @click="router.push(`/cases/${courseId}`)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h5M8 16h3"/></svg>进入案例分析练习（50 道）</button></div>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import api from '../../utils/api'
const route = useRoute(); const router = useRouter(); const authStore = useAuthStore()
const courseId = route.params.courseId; const courseName = ref(''); const chapters = ref([]); const loading = ref(true); const errorMessage = ref('')
onMounted(loadData)
async function loadData() { loading.value = true; errorMessage.value = ''; try { const [courseRes, chaptersRes] = await Promise.all([api.get(`/api/courses/${courseId}`), api.get(`/api/chapters/course/${courseId}`)]); courseName.value = courseRes.data.title; chapters.value = chaptersRes.data } catch (error) { errorMessage.value = error.response?.data?.message || '章节加载失败，请稍后重试。' } finally { loading.value = false } }
function enterChapter(id) { router.push(`/chapter/${id}`) }
function logout() { authStore.logout(); router.push('/login') }
</script>

<style scoped>
.page-wrapper { min-height: 100vh; background: #f4f6fa; color: #242936; }.top-bar { position: sticky; top: 0; z-index: 10; display: flex; min-height: 64px; align-items: center; justify-content: space-between; padding: 0 32px; border-bottom: 1px solid #e7eaf0; background: rgba(255,255,255,.96); box-shadow: 0 2px 12px rgba(37,45,65,.05) }.brand { display: inline-flex; align-items: center; gap: 10px; padding: 8px 0; border: 0; background: transparent; color: #222733; font-size: 18px; font-weight: 700; cursor: pointer }.brand-mark { width: 24px; height: 24px }.user-info { display: flex; align-items: center; gap: 14px; color: #626a78; font-size: 14px }.user-info button { padding: 7px 16px; border: 1px solid #d9dde5; border-radius: 8px; background: #fff; color: #363c49; cursor: pointer }.content { width: min(920px, calc(100% - 40px)); margin: 0 auto; padding: 32px 0 58px }.back-link { display: inline-flex; align-items: center; gap: 5px; padding: 5px 0; border: 0; background: transparent; color: #606dda; cursor: pointer }.back-link svg, .chapter-action svg, .case-entry svg { width: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2 }.page-heading { margin: 28px 0 25px }.page-heading p { margin-bottom: 7px; color: #6372df; font-size: 12px; font-weight: 700; letter-spacing: .12em }.page-heading h1 { margin: 0 0 9px; font-size: clamp(25px, 3vw, 34px) }.page-heading span { color: #7b8290; font-size: 14px }.chapter-list { display: flex; flex-direction: column; gap: 11px; padding: 0; list-style: none }.chapter-list button { display: grid; width: 100%; grid-template-columns: 60px minmax(0,1fr) auto; align-items: center; gap: 18px; padding: 17px 20px; border: 1px solid #e4e7ed; border-radius: 13px; background: #fff; color: inherit; text-align: left; box-shadow: 0 4px 14px rgba(39,48,70,.045); cursor: pointer; transition: .2s }.chapter-list button:hover { transform: translateX(4px); border-color: #cdd3f5; box-shadow: 0 8px 22px rgba(39,48,70,.09) }.chapter-order { display: grid; width: 48px; height: 48px; place-items: center; border-radius: 12px; background: #eef0ff; color: #5e6dde; font-size: 17px; font-weight: 750 }.chapter-copy { display: flex; min-width: 0; flex-direction: column; gap: 4px }.chapter-copy small { color: #969ca7; font-size: 11px }.chapter-copy strong { overflow: hidden; font-size: 16px; text-overflow: ellipsis; white-space: nowrap }.chapter-action { display: inline-flex; align-items: center; gap: 5px; color: #6875dc; font-size: 13px }.case-entry { margin-top: 28px; text-align: center }.case-entry button { display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px; border: 0; border-radius: 10px; background: #6574e8; color: #fff; cursor: pointer }.state-card { padding: 58px 24px; border: 1px solid #e5e8ef; border-radius: 16px; background: #fff; color: #747b89; text-align: center }.error-state p { margin-bottom: 15px; color: #b54747 }.error-state button { padding: 9px 17px; border: 0; border-radius: 8px; background: #6574e8; color: #fff }
@media (max-width: 640px) { .top-bar { min-height: 58px; padding: 0 16px }.brand { font-size: 16px }.user-info span { display: none }.content { width: calc(100% - 24px); padding-top: 22px }.chapter-list button { grid-template-columns: 48px 1fr; gap: 13px; padding: 14px }.chapter-order { width: 44px; height: 44px }.chapter-action { display: none } }
</style>
