<template>
  <div class="admin-wrapper">
    <aside class="sidebar">
      <h2>🔧 管理后台</h2>
      <nav>
        <a class="nav-item" @click="$router.push('/admin')">📚 课程/章节管理</a>
        <a class="nav-item active">📝 题库管理</a>
        <a class="nav-item" @click="$router.push('/admin/cases')">📋 案例分析管理</a>
      </nav>
    </aside>
    <main class="admin-content">
      <div class="page-header">
        <h2>选择题题库管理</h2>
        <button @click="showAddForm = true" class="btn-add">+ 新增题目</button>
      </div>

      <!-- 筛选 -->
      <div class="filters">
        <select v-model="filterCourse" @change="onCourseChange">
          <option value="">请选择课程</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</option>
        </select>
        <select v-model="filterChapter" @change="loadQuestions" :disabled="!filterCourse">
          <option value="">全部章节</option>
          <option v-for="ch in chaptersOfCourse" :key="ch.id" :value="ch.id">第{{ ch.chapter_order }}章 {{ ch.title }}</option>
        </select>
      </div>

      <!-- 题目列表 -->
      <div class="question-list">
        <div v-for="q in questions" :key="q.id" class="q-item">
          <div class="q-info">
            <p class="q-stem">{{ q.stem }}</p>
            <p class="q-meta">答案：{{ q.correct_answer }} | {{ q.chapter_title }} {{ q.exam_year ? '| ' + q.exam_year : '' }}</p>
          </div>
          <div class="q-actions">
            <button @click="editQuestion(q)" class="btn-edit">编辑</button>
            <button @click="deleteQuestion(q.id)" class="btn-del">删除</button>
          </div>
        </div>
      </div>

      <!-- 新增/编辑表单 -->
      <div v-if="showAddForm" class="modal-overlay" @click.self="showAddForm = false">
        <div class="modal">
          <h3>{{ editingId ? '编辑题目' : '新增题目' }}</h3>
          <div class="form-group" v-if="!editingId">
            <label>所属章节</label>
            <select v-model="form.chapter_id">
              <option value="">请选择章节</option>
              <option v-for="ch in chaptersOfCourse" :key="ch.id" :value="ch.id">第{{ ch.chapter_order }}章 {{ ch.title }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>题干</label>
            <textarea v-model="form.stem" rows="3"></textarea>
          </div>
          <div class="form-row">
            <div class="form-group"><label>选项A</label><input v-model="form.option_a" /></div>
            <div class="form-group"><label>选项B</label><input v-model="form.option_b" /></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>选项C</label><input v-model="form.option_c" /></div>
            <div class="form-group"><label>选项D</label><input v-model="form.option_d" /></div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>正确答案</label>
              <select v-model="form.correct_answer"><option v-for="o in 'ABCD'" :key="o">{{ o }}</option></select>
            </div>
            <div class="form-group"><label>真题年份</label><input v-model="form.exam_year" placeholder="如：2023年真题" /></div>
          </div>
          <div class="form-group"><label>解析</label><textarea v-model="form.explanation" rows="3"></textarea></div>
          <div class="modal-actions">
            <button @click="saveQuestion" class="btn-save">保存</button>
            <button @click="showAddForm = false" class="btn-cancel">取消</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '../../utils/api'

const courses = ref([])
const chaptersOfCourse = ref([])
const questions = ref([])
const filterCourse = ref('')
const filterChapter = ref('')
const showAddForm = ref(false)
const editingId = ref(null)
const form = ref({ stem: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'A', explanation: '', exam_year: '', chapter_id: '' })

onMounted(async () => {
  const { data } = await api.get('/api/courses')
  courses.value = data
})

async function onCourseChange() {
  filterChapter.value = ''
  chaptersOfCourse.value = []
  if (filterCourse.value) {
    const { data } = await api.get(`/api/chapters/course/${filterCourse.value}`)
    chaptersOfCourse.value = data
  }
  loadQuestions()
}

async function loadQuestions() {
  let params = ''
  const parts = []
  if (filterCourse.value) parts.push(`course_id=${filterCourse.value}`)
  if (filterChapter.value) parts.push(`chapter_id=${filterChapter.value}`)
  if (parts.length) params = '?' + parts.join('&')
  const { data } = await api.get(`/api/admin/questions${params}`)
  questions.value = data
}

function editQuestion(q) {
  editingId.value = q.id
  form.value = { ...q }
  showAddForm.value = true
}

async function saveQuestion() {
  if (editingId.value) {
    await api.put(`/api/admin/question/${editingId.value}`, form.value)
  } else {
    if (!filterCourse.value || !form.value.chapter_id) {
      alert('请先选择课程和章节')
      return
    }
    await api.post('/api/admin/question', { ...form.value, course_id: filterCourse.value })
  }
  showAddForm.value = false
  editingId.value = null
  form.value = { stem: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'A', explanation: '', exam_year: '', chapter_id: '' }
  loadQuestions()
}

async function deleteQuestion(id) {
  if (confirm('确定删除此题目？')) {
    await api.delete(`/api/admin/question/${id}`)
    loadQuestions()
  }
}
</script>

<style scoped>
.admin-wrapper { display: flex; min-height: 100vh; }
.sidebar { width: 240px; background: #1a1a2e; color: white; padding: 24px 16px; }
.sidebar h2 { font-size: 18px; margin-bottom: 32px; padding-left: 8px; }
.nav-item { display: block; padding: 12px 16px; border-radius: 8px; cursor: pointer; margin-bottom: 4px; color: #ccc; font-size: 14px; }
.nav-item:hover, .nav-item.active { background: #16213e; color: white; }
.admin-content { flex: 1; padding: 32px; background: #f5f7fa; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.btn-add { padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; }
.filters { margin-bottom: 20px; }
.filters select { padding: 8px 16px; border: 1px solid #ddd; border-radius: 6px; }
.question-list { display: flex; flex-direction: column; gap: 8px; }
.q-item { display: flex; justify-content: space-between; align-items: center; background: white; padding: 16px 20px; border-radius: 8px; }
.q-stem { font-size: 14px; margin-bottom: 4px; }
.q-meta { font-size: 12px; color: #999; }
.q-actions { display: flex; gap: 8px; }
.btn-edit { padding: 4px 12px; border: 1px solid #667eea; color: #667eea; border-radius: 4px; background: white; cursor: pointer; }
.btn-del { padding: 4px 12px; border: 1px solid #e74c3c; color: #e74c3c; border-radius: 4px; background: white; cursor: pointer; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: white; border-radius: 12px; padding: 32px; width: 600px; max-height: 80vh; overflow-y: auto; }
.modal h3 { margin-bottom: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; margin-bottom: 4px; font-size: 13px; font-weight: 500; }
.form-group input, .form-group textarea, .form-group select { width: 100%; padding: 8px 12px; border: 1px solid #ddd; border-radius: 6px; box-sizing: border-box; }
.form-row { display: flex; gap: 16px; }
.form-row .form-group { flex: 1; }
.modal-actions { display: flex; gap: 12px; margin-top: 20px; }
.btn-save { padding: 10px 24px; background: #27ae60; color: white; border: none; border-radius: 6px; cursor: pointer; }
.btn-cancel { padding: 10px 24px; background: #95a5a6; color: white; border: none; border-radius: 6px; cursor: pointer; }
</style>
