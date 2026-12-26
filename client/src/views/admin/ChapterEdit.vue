<template>
  <div class="admin-wrapper">
    <aside class="sidebar">
      <h2>🔧 管理后台</h2>
      <nav>
        <a class="nav-item" @click="$router.push('/admin')">📚 课程/章节管理</a>
        <a class="nav-item" @click="$router.push('/admin/questions')">📝 题库管理</a>
        <a class="nav-item" @click="$router.push('/admin/cases')">📋 案例分析管理</a>
      </nav>
    </aside>
    <main class="admin-content">
      <div class="edit-header">
        <h2>编辑章节：{{ chapter.title }}</h2>
        <button @click="$router.push('/admin')" class="btn-back">← 返回</button>
      </div>

      <!-- 思维导图编辑 -->
      <section class="edit-section">
        <h3>📊 思维导图编辑</h3>
        <textarea v-model="mindmapJson" class="json-editor" rows="10" placeholder="输入思维导图JSON结构"></textarea>
        <button @click="saveMindmap" class="btn-save">保存思维导图</button>
      </section>

      <!-- 章节正文编辑 -->
      <section class="edit-section">
        <h3>📖 章节正文编辑</h3>
        <p class="hint">选中文字后可设置红色底色标记重点</p>
        <div class="toolbar">
          <button @click="markRed" class="btn-red">🔴 标红重点</button>
        </div>
        <div ref="editorRef" class="rich-editor" contenteditable="true" v-html="chapter.content"></div>
        <button @click="saveContent" class="btn-save">保存正文内容</button>
      </section>

      <p v-if="saveMsg" class="save-msg">{{ saveMsg }}</p>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import api from '../../utils/api'

const route = useRoute()
const chapterId = route.params.chapterId
const chapter = ref({})
const mindmapJson = ref('')
const editorRef = ref(null)
const saveMsg = ref('')

onMounted(async () => {
  const { data } = await api.get(`/api/chapters/${chapterId}`)
  chapter.value = data
  mindmapJson.value = JSON.stringify(data.mindmap_data, null, 2) || ''
})

function markRed() {
  const selection = window.getSelection()
  if (selection && selection.toString().trim()) {
    const range = selection.getRangeAt(0)
    const span = document.createElement('span')
    span.style.backgroundColor = '#ffcccc'
    span.style.padding = '2px 4px'
    span.style.borderRadius = '3px'
    range.surroundContents(span)
  }
}

async function saveMindmap() {
  try {
    const data = JSON.parse(mindmapJson.value)
    await api.put(`/api/admin/chapter/${chapterId}/mindmap`, { mindmap_data: data })
    saveMsg.value = '✅ 思维导图保存成功'
    setTimeout(() => saveMsg.value = '', 3000)
  } catch (e) {
    saveMsg.value = '❌ JSON格式错误'
  }
}

async function saveContent() {
  const content = editorRef.value.innerHTML
  await api.put(`/api/admin/chapter/${chapterId}/content`, { content })
  saveMsg.value = '✅ 正文内容保存成功'
  setTimeout(() => saveMsg.value = '', 3000)
}
</script>

<style scoped>
.admin-wrapper { display: flex; min-height: 100vh; }
.sidebar { width: 240px; background: #1a1a2e; color: white; padding: 24px 16px; }
.sidebar h2 { font-size: 18px; margin-bottom: 32px; padding-left: 8px; }
.nav-item { display: block; padding: 12px 16px; border-radius: 8px; cursor: pointer; margin-bottom: 4px; color: #ccc; font-size: 14px; }
.nav-item:hover { background: #16213e; color: white; }
.admin-content { flex: 1; padding: 32px; background: #f5f7fa; overflow-y: auto; }
.edit-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.btn-back { padding: 8px 16px; border: 1px solid #ddd; border-radius: 6px; background: white; cursor: pointer; }
.edit-section { background: white; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
.edit-section h3 { margin-bottom: 16px; }
.hint { color: #999; font-size: 13px; margin-bottom: 12px; }
.json-editor { width: 100%; font-family: monospace; font-size: 13px; padding: 12px; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; }
.toolbar { margin-bottom: 12px; }
.btn-red { padding: 6px 14px; background: #e74c3c; color: white; border: none; border-radius: 6px; cursor: pointer; }
.rich-editor {
  min-height: 400px; border: 1px solid #ddd; border-radius: 8px;
  padding: 16px; line-height: 1.8; font-size: 15px; overflow-y: auto; max-height: 600px;
}
.rich-editor:focus { border-color: #667eea; outline: none; }
.btn-save { margin-top: 12px; padding: 10px 24px; background: #27ae60; color: white; border: none; border-radius: 6px; cursor: pointer; }
.btn-save:hover { background: #219a52; }
.save-msg { margin-top: 16px; font-size: 14px; color: #27ae60; }
</style>
