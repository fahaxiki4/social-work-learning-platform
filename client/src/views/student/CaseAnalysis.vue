<template>
  <div class="page-wrapper">
    <header class="top-bar">
      <button class="brand" type="button" @click="router.push('/')">
        <svg class="brand-mark" viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="3" width="11" height="11" rx="2" fill="#55c57a"/><rect x="14" y="6" width="11" height="11" rx="2" fill="#6c7ce7"/><rect x="7" y="14" width="11" height="11" rx="2" fill="#f4c15d"/><rect x="15" y="15" width="8" height="8" rx="1.5" fill="#ef6f7b"/></svg>
        <span>社会工作学习平台</span>
      </button>
      <button class="back-button" type="button" @click="router.back()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>返回
      </button>
    </header>

    <main class="case-content">
      <div class="page-heading">
        <div><p>案例题库</p><h1>案例分析练习</h1><span>结合案例情境作答，再展开参考答案与答题思路进行核对。</span></div>
        <strong v-if="!loading">共 {{ cases.length }} 道</strong>
      </div>

      <div v-if="loading" class="state-card">正在加载案例题...</div>
      <div v-else-if="errorMessage" class="state-card error-state"><p>{{ errorMessage }}</p><button type="button" @click="loadCases">重新加载</button></div>
      <div v-else class="case-list">
        <article v-for="(item, idx) in cases" :key="item.id" class="case-card">
          <div class="case-header">
            <span class="case-number">案例 {{ String(idx + 1).padStart(2, '0') }}</span>
            <span v-if="item.is_ai_generated" class="source-tag">题库原题</span>
          </div>
          <div class="case-description">{{ item.case_description }}</div>
          <button type="button" class="toggle-button" :aria-expanded="Boolean(expandedItems[idx])" @click="toggleAnswer(idx)">
            {{ expandedItems[idx] ? '收起答案' : '显示答案' }}
            <svg viewBox="0 0 24 24" aria-hidden="true" :class="{ rotated: expandedItems[idx] }"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div v-if="expandedItems[idx]" class="answer-content">
            <section v-if="item.sample_answer"><h2>参考答案</h2><p>{{ item.sample_answer }}</p></section>
            <section v-if="item.solution_approach"><h2>答题思路</h2><p>{{ item.solution_approach }}</p></section>
            <p v-if="!item.sample_answer && !item.solution_approach" class="loading-hint">正在加载答案...</p>
          </div>
        </article>
        <p v-if="cases.length === 0" class="state-card">暂无案例分析题</p>
      </div>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../../utils/api'

const route = useRoute()
const router = useRouter()
const courseId = route.params.courseId
const cases = ref([])
const expandedItems = ref({})
const loading = ref(true)
const errorMessage = ref('')

onMounted(loadCases)

async function loadCases() {
  loading.value = true
  errorMessage.value = ''
  try {
    const { data } = await api.get(`/api/cases/course/${courseId}`)
    cases.value = data
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '案例题加载失败，请稍后重试。'
  } finally {
    loading.value = false
  }
}

async function toggleAnswer(idx) {
  expandedItems.value[idx] = !expandedItems.value[idx]
  if (expandedItems.value[idx] && !cases.value[idx].sample_answer) {
    const { data } = await api.get(`/api/cases/${cases.value[idx].id}`)
    cases.value[idx] = data
  }
}
</script>

<style scoped>
.page-wrapper { min-height: 100vh; background: #f4f6fa; color: #242936; }
.top-bar { position: sticky; top: 0; z-index: 10; display: flex; min-height: 64px; align-items: center; justify-content: space-between; padding: 0 32px; border-bottom: 1px solid #e7eaf0; background: rgba(255,255,255,.96); box-shadow: 0 2px 12px rgba(37,45,65,.05); }
.brand, .back-button { display: inline-flex; align-items: center; border: 0; background: transparent; cursor: pointer; }
.brand { gap: 10px; color: #222733; font-size: 18px; font-weight: 700; }
.brand-mark { width: 24px; height: 24px; }
.back-button { gap: 4px; padding: 7px 14px; border: 1px solid #d9dde5; border-radius: 8px; color: #454c59; }
.back-button svg, .toggle-button svg { width: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.case-content { width: min(1040px, calc(100% - 40px)); margin: 0 auto; padding: 34px 0 64px; }
.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
.page-heading p { margin: 0 0 7px; color: #6372df; font-size: 12px; font-weight: 700; letter-spacing: .12em; }
.page-heading h1 { margin: 0 0 8px; font-size: clamp(26px, 3vw, 34px); }
.page-heading span { color: #7b8290; font-size: 14px; }
.page-heading strong { flex: 0 0 auto; padding: 8px 13px; border: 1px solid #dce0f7; border-radius: 999px; background: #f0f2ff; color: #5d6bd7; font-size: 13px; }
.case-list { display: flex; flex-direction: column; gap: 16px; }
.case-card { padding: 24px 26px; border: 1px solid #e4e7ed; border-radius: 15px; background: #fff; box-shadow: 0 5px 18px rgba(39,48,70,.055); }
.case-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.case-number { color: #5f6ede; font-size: 16px; font-weight: 750; }
.source-tag { padding: 4px 9px; border-radius: 999px; background: #eef0ff; color: #6875dc; font-size: 11px; }
.case-description { color: #353b47; font-size: 15px; line-height: 1.9; white-space: pre-wrap; }
.toggle-button { display: inline-flex; align-items: center; gap: 6px; margin-top: 18px; padding: 9px 16px; border: 0; border-radius: 8px; background: #6574e8; color: #fff; cursor: pointer; }
.toggle-button svg { transition: transform .2s; }.toggle-button svg.rotated { transform: rotate(180deg); }
.answer-content { display: grid; gap: 15px; margin-top: 17px; padding: 20px; border: 1px solid #e2e6f8; border-radius: 11px; background: #f8f9ff; }
.answer-content section + section { padding-top: 15px; border-top: 1px solid #e2e6f4; }
.answer-content h2 { margin: 0 0 8px; color: #5362d0; font-size: 15px; }
.answer-content p { margin: 0; color: #454c5a; font-size: 14px; line-height: 1.85; white-space: pre-wrap; }
.state-card { padding: 60px 24px; border: 1px solid #e5e8ef; border-radius: 15px; background: #fff; color: #747b89; text-align: center; }
.error-state p { margin: 0 0 14px; color: #b54747; }.error-state button { padding: 8px 16px; border: 0; border-radius: 8px; background: #6574e8; color: #fff; cursor: pointer; }
.loading-hint { color: #8c93a1; }
@media (max-width: 680px) { .top-bar { min-height: 58px; padding: 0 15px; }.brand { font-size: 16px; }.case-content { width: calc(100% - 24px); padding-top: 24px; }.page-heading { align-items: flex-start; }.page-heading span { display: block; }.case-card { padding: 19px 17px; }.case-description { font-size: 14px; line-height: 1.8; }.answer-content { padding: 16px; } }
</style>
