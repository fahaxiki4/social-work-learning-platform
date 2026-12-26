<template>
  <div class="admin-wrapper">
    <aside class="sidebar">
      <h2>🔧 管理后台</h2>
      <nav>
        <a class="nav-item" @click="$router.push('/admin')">📚 课程/章节管理</a>
        <a class="nav-item" @click="$router.push('/admin/questions')">📝 题库管理</a>
        <a class="nav-item active">📋 案例分析管理</a>
      </nav>
    </aside>
    <main class="admin-content">
      <div class="page-header">
        <h2>案例分析管理</h2>
        <button @click="showAddForm = true" class="btn-add" :disabled="!selectedCourse">+ 新增案例</button>
      </div>

      <!-- 课程选择 -->
      <div class="filters">
        <select v-model="selectedCourse" @change="loadCases">
          <option value="">请选择课程</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</option>
        </select>
      </div>

      <div class="case-list" v-if="selectedCourse">
        <div v-for="c in cases" :key="c.id" class="case-item">
          <div class="case-info">
            <p class="case-desc">{{ c.case_description?.substring(0, 100) }}...</p>
            <p class="case-meta">
              <span v-if="c.is_ai_generated" class="ai-tag">AI生成</span>
              <span v-if="c.sample_answer">已有答案</span>
              <span v-else class="no-answer">缺少答案</span>
            </p>
          </div>
          <div class="case-actions">
            <button @click="editCase(c)" class="btn-edit">编辑</button>
            <button @click="deleteCase(c.id)" class="btn-del">删除</button>
          </div>
        </div>
      </div>

      <!-- 编辑表单 -->
      <div v-if="showAddForm" class="modal-overlay" @click.self="showAddForm = false">
        <div class="modal">
          <h3>{{ editingId ? '编辑案例' : '新增案例' }}</h3>
          <div class="form-group">
            <label>案例描述</label>
            <textarea v-model="form.case_description" rows="6"></textarea>
          </div>
          <div class="form-group">
            <label>参考答案</label>
            <textarea v-model="form.sample_answer" rows="5"></textarea>
          </div>
          <div class="form-group">
            <label>答题思路</label>
            <textarea v-model="form.solution_approach" rows="4"></textarea>
          </div>
          <div class="modal-actions">
            <button @click="saveCase" class="btn-save">保存</button>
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

const cases = ref([])
const courses = ref([])
const selectedCourse = ref('')
const showAddForm = ref(false)
const editingId = ref(null)
const form = ref({ case_description: '', sample_answer: '', solution_approach: '' })

onMounted(async () => {
  const { data } = await api.get('/api/courses')
  courses.value = data
})

async function loadCases() {
  if (!selectedCourse.value) { cases.value = []; return }
  const { data } = await api.get(`/api/admin/cases?course_id=${selectedCourse.value}`)
  cases.value = data
}

function editCase(c) {
  editingId.value = c.id
  form.value = { ...c }
  showAddForm.value = true
}

async function saveCase() {
  if (editingId.value) {
    await api.put(`/api/admin/case/${editingId.value}`, form.value)
  } else {
    await api.post('/api/admin/case', { ...form.value, course_id: selectedCourse.value })
  }
  showAddForm.value = false
  editingId.value = null
  form.value = { case_description: '', sample_answer: '', solution_approach: '' }
  loadCases()
}

async function deleteCase(id) {
  if (confirm('确定删除此案例？')) {
    await api.delete(`/api/admin/case/${id}`)
    loadCases()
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
.btn-add:disabled { background: #aaa; cursor: not-allowed; }
.filters { margin-bottom: 20px; }
.filters select { padding: 8px 16px; border: 1px solid #ddd; border-radius: 6px; }
.case-list { display: flex; flex-direction: column; gap: 8px; }
.case-item { display: flex; justify-content: space-between; align-items: center; background: white; padding: 16px 20px; border-radius: 8px; }
.case-desc { font-size: 14px; margin-bottom: 4px; }
.case-meta { font-size: 12px; color: #999; }
.ai-tag { background: #9b59b6; color: white; padding: 1px 6px; border-radius: 3px; font-size: 11px; }
.no-answer { color: #e74c3c; }
.case-actions { display: flex; gap: 8px; }
.btn-edit { padding: 4px 12px; border: 1px solid #667eea; color: #667eea; border-radius: 4px; background: white; cursor: pointer; }
.btn-del { padding: 4px 12px; border: 1px solid #e74c3c; color: #e74c3c; border-radius: 4px; background: white; cursor: pointer; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: white; border-radius: 12px; padding: 32px; width: 700px; max-height: 80vh; overflow-y: auto; }
.modal h3 { margin-bottom: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; margin-bottom: 4px; font-size: 13px; font-weight: 500; }
.form-group textarea { width: 100%; padding: 10px 12px; border: 1px solid #ddd; border-radius: 6px; box-sizing: border-box; font-size: 14px; }
.modal-actions { display: flex; gap: 12px; margin-top: 20px; }
.btn-save { padding: 10px 24px; background: #27ae60; color: white; border: none; border-radius: 6px; cursor: pointer; }
.btn-cancel { padding: 10px 24px; background: #95a5a6; color: white; border: none; border-radius: 6px; cursor: pointer; }
</style>
