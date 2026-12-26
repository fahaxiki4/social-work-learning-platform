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
        <span class="user-name">{{ authStore.user?.nickname || authStore.user?.username }}</span>
        <button type="button" class="btn-outline" @click="logout">退出登录</button>
      </div>
    </header>

    <main class="detail-content">
      <div v-if="loading" class="state-card">正在加载章节内容...</div>
      <div v-else-if="loadError" class="state-card error-state">
        <p>{{ loadError }}</p>
        <button type="button" class="btn-primary" @click="loadChapter">重新加载</button>
      </div>

      <template v-else>
        <nav class="breadcrumb" aria-label="面包屑导航">
          <button type="button" @click="router.back()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            返回章节列表
          </button>
        </nav>

        <div class="chapter-heading">
          <div>
            <p class="eyebrow">第 {{ chapter.chapter_order }} 章</p>
            <h1>{{ chapter.title }}</h1>
          </div>
          <span v-if="chapter.source_document" class="source-badge">原书版式</span>
        </div>

        <details v-if="mindmapData" class="mindmap-section" open>
          <summary>
            <span class="summary-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" />
                <path d="M12 7.5v4M5 15.5v-4h14v4" />
              </svg>
            </span>
            章节思维导图
            <span class="summary-hint">点击展开</span>
          </summary>
          <div class="mindmap-container">
            <MindmapNode :node="mindmapData" @node-click="handleMindmapClick" />
          </div>
        </details>

        <section class="study-layout">
          <article ref="documentPanelRef" class="document-panel">
            <div class="panel-header document-header">
              <div class="panel-title">
                <span class="title-icon book-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5v-17Z" />
                    <path d="M4 19V4.5M8 6h8M8 10h8" />
                  </svg>
                </span>
                <div>
                  <h2>章节内容</h2>
                  <p v-if="chapter.source_document">
                    {{ chapter.source_document.title }} · PDF 第 {{ chapter.source_document.start_page }}-{{ chapter.source_document.end_page }} 页
                  </p>
                </div>
              </div>

              <div class="view-switch" role="tablist" aria-label="正文显示方式">
                <button
                  v-if="chapter.source_document"
                  type="button"
                  role="tab"
                  :aria-selected="viewMode === 'pdf'"
                  :class="{ active: viewMode === 'pdf' }"
                  @click="setViewMode('pdf')"
                >
                  原书版式
                </button>
                <button
                  type="button"
                  role="tab"
                  :aria-selected="viewMode === 'text'"
                  :class="{ active: viewMode === 'text' }"
                  @click="setViewMode('text')"
                >
                  可复制文本
                </button>
              </div>
            </div>

            <div v-if="viewMode === 'pdf'" class="pdf-viewer-wrap">
              <div v-if="bookLoading" class="pdf-state">正在载入原书页面...</div>
              <div v-else-if="bookError" class="pdf-state pdf-error">
                <p>{{ bookError }}</p>
                <button type="button" class="btn-primary" @click="loadBook">重新载入原书</button>
              </div>
              <template v-else-if="bookUrl">
                <iframe
                  class="pdf-viewer"
                  :src="bookUrl"
                  :title="`${chapter.title}原书页面`"
                  loading="eager"
                />
                <div class="pdf-footer">
                  <span>当前显示 PDF 第 {{ currentPdfPage }} 页</span>
                  <a :href="bookUrl" target="_blank" rel="noopener">在新窗口打开原书</a>
                </div>
              </template>
            </div>

            <div v-else class="text-view">
              <p class="text-mode-tip">此视图便于复制文字和使用学习高亮；遇到表格、插图或特殊符号时请以“原书版式”为准。</p>
              <div
                ref="contentRef"
                class="chapter-body"
                v-html="chapter.content"
                @mouseup="handleTextSelect"
                @click="handleContentClick"
              />

              <div v-if="showToolbar" class="highlight-toolbar" :style="toolbarStyle">
                <button type="button" class="hl-btn green" @click="addHighlight('highlight_green')">绿色高亮</button>
                <button type="button" class="hl-btn yellow" @click="addHighlight('highlight_yellow')">黄色高亮</button>
              </div>
              <div v-if="showEraseToolbar" class="highlight-toolbar erase" :style="eraseToolbarStyle">
                <button type="button" class="hl-btn erase-btn" @click="removeHighlight">取消高亮</button>
              </div>
            </div>
          </article>

          <aside class="notes-panel">
            <div class="panel-header note-header">
              <div class="panel-title">
                <span class="title-icon note-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 3h10l4 4v14H5V3Z" /><path d="M15 3v5h4M8 12h8M8 16h6" />
                  </svg>
                </span>
                <div>
                  <h2>学习笔记</h2>
                  <p>支持富文本与自动保存</p>
                </div>
              </div>
              <span class="save-status" :class="saveState">{{ saveStatus }}</span>
            </div>

            <div class="note-editor-shell">
              <div ref="noteEditorRef" class="note-editor" />
            </div>
            <div class="note-footer">
              <span>{{ noteLength }} 字</span>
              <span>停止输入 1 秒后自动保存</span>
            </div>
          </aside>
        </section>

        <div class="practice-entry">
          <button type="button" class="btn-practice" @click="router.push(`/practice/${chapterId}`)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h5M8 16h3" /></svg>
            进入本章选择题练习
          </button>
        </div>
      </template>
    </main>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'
import { useAuthStore } from '../../stores/auth'
import api from '../../utils/api'
import MindmapNode from '../../components/MindmapNode.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const chapterId = route.params.chapterId

const chapter = ref({})
const mindmapData = ref(null)
const loading = ref(true)
const loadError = ref('')
const viewMode = ref('pdf')
const bookUrl = ref('')
const bookBaseUrl = ref('')
const currentPdfPage = ref(1)
const bookLoading = ref(false)
const bookError = ref('')

const noteEditorRef = ref(null)
const noteLength = ref(0)
const saveStatus = ref('')
const saveState = ref('')
let noteEditor = null
let saveTimer = null
let hasPendingNote = false

const showToolbar = ref(false)
const showEraseToolbar = ref(false)
const toolbarStyle = reactive({ top: '0px', left: '0px' })
const eraseToolbarStyle = reactive({ top: '0px', left: '0px' })
const contentRef = ref(null)
const documentPanelRef = ref(null)
let activeHighlightEl = null

onMounted(loadChapter)

onBeforeUnmount(() => {
  clearTimeout(saveTimer)
  if (hasPendingNote) saveNote()
  if (bookUrl.value.startsWith('blob:')) URL.revokeObjectURL(bookUrl.value)
})

async function loadChapter() {
  loading.value = true
  loadError.value = ''

  try {
    const [{ data }, noteResponse] = await Promise.all([
      api.get(`/api/chapters/${chapterId}`),
      api.get(`/api/annotations/note/${chapterId}`)
    ])

    chapter.value = data
    mindmapData.value = normalizeMindmap(data.mindmap_data)
    viewMode.value = data.source_document ? 'pdf' : 'text'
    loading.value = false

    await nextTick()
    initNoteEditor(noteResponse.data?.content || '')

    if (data.source_document) await loadBook()
    else await restoreCurrentHighlights()
  } catch (error) {
    loading.value = false
    loadError.value = error.response?.data?.message || '章节加载失败，请检查网络连接后重试。'
  }
}

function normalizeMindmap(value) {
  if (!value) return null
  if (typeof value === 'object') return value
  try { return JSON.parse(value) } catch { return null }
}

async function loadBook() {
  if (!chapter.value.source_document) return
  bookLoading.value = true
  bookError.value = ''

  try {
    const { data } = await api.get(`/api/books/${chapter.value.source_document.key}/access`)
    bookBaseUrl.value = data.url
    jumpToPdfPage(chapter.value.source_document.start_page, false)
  } catch (error) {
    bookError.value = error.response?.data?.message || '原书载入失败，请稍后重试。'
  } finally {
    bookLoading.value = false
  }
}

function initNoteEditor(initialContent) {
  if (!noteEditorRef.value || noteEditor) return

  noteEditor = new Quill(noteEditorRef.value, {
    theme: 'snow',
    placeholder: '请输入笔记...',
    modules: {
      toolbar: [
        [{ header: [1, 2, 3, false] }],
        ['bold', { color: [] }, 'italic', 'strike'],
        [{ list: 'bullet' }, { list: 'ordered' }],
        [{ indent: '-1' }, { indent: '+1' }],
        ['link'],
        [{ align: [] }],
        ['code-block'],
        ['clean']
      ]
    }
  })

  if (initialContent) {
    const html = looksLikeHtml(initialContent)
      ? initialContent
      : `<p>${escapeHtml(initialContent).replace(/\n/g, '<br>')}</p>`
    noteEditor.clipboard.dangerouslyPasteHTML(html, 'silent')
  }

  updateNoteLength()
  addToolbarLabels()
  noteEditor.on('text-change', (_delta, _oldDelta, source) => {
    if (source !== 'user') return
    updateNoteLength()
    queueNoteSave()
  })
}

function looksLikeHtml(value) {
  return /<\/?[a-z][\s\S]*>/i.test(value)
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function updateNoteLength() {
  noteLength.value = noteEditor ? noteEditor.getText().trim().length : 0
}

function addToolbarLabels() {
  const toolbar = noteEditorRef.value?.parentElement?.querySelector('.ql-toolbar')
  if (!toolbar) return

  const labels = {
    '.ql-header': '正文与标题样式',
    '.ql-bold': '加粗',
    '.ql-color': '文字颜色',
    '.ql-italic': '斜体',
    '.ql-strike': '删除线',
    '.ql-list[value="bullet"]': '项目符号',
    '.ql-list[value="ordered"]': '编号列表',
    '.ql-indent[value="-1"]': '减少缩进',
    '.ql-indent[value="+1"]': '增加缩进',
    '.ql-link': '插入链接',
    '.ql-align': '对齐方式',
    '.ql-code-block': '代码块',
    '.ql-clean': '清除格式'
  }

  Object.entries(labels).forEach(([selector, label]) => {
    toolbar.querySelectorAll(selector).forEach(element => {
      element.title = label
      element.setAttribute('aria-label', label)
    })
  })
}

function queueNoteSave() {
  hasPendingNote = true
  saveStatus.value = '等待保存...'
  saveState.value = 'saving'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveNote, 1000)
}

async function saveNote() {
  if (!noteEditor || !hasPendingNote) return
  clearTimeout(saveTimer)
  saveStatus.value = '保存中...'
  saveState.value = 'saving'

  const content = noteLength.value > 0 ? noteEditor.root.innerHTML : ''
  try {
    await api.post('/api/annotations/note', {
      chapter_id: Number(chapterId),
      content
    })
    hasPendingNote = false
    saveStatus.value = '已保存'
    saveState.value = 'saved'
    setTimeout(() => {
      if (!hasPendingNote) saveStatus.value = ''
    }, 2200)
  } catch {
    saveStatus.value = '保存失败，将自动重试'
    saveState.value = 'error'
    saveTimer = setTimeout(saveNote, 4000)
  }
}

async function setViewMode(mode) {
  viewMode.value = mode
  showToolbar.value = false
  showEraseToolbar.value = false
  if (mode === 'text') {
    await nextTick()
    await restoreCurrentHighlights()
  }
}

async function restoreCurrentHighlights() {
  restoreGlobalFocusMarks()
  const highlights = chapter.value.annotations?.filter(item => item.type !== 'note') || []
  restoreHighlights(highlights)
}

function findTextNode(text, context = '') {
  const contentElement = contentRef.value
  if (!contentElement || !text) return null
  const walker = document.createTreeWalker(contentElement, NodeFilter.SHOW_TEXT)
  const candidates = []
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.parentElement?.closest('.admin-focus-note')) continue
    let index = node.textContent.indexOf(text)
    let length = text.length
    if (index === -1) {
      const target = normalizeFocusText(text)
      const normalizedNode = normalizeFocusText(node.textContent, true)
      const normalizedIndex = normalizedNode.text.indexOf(target)
      if (normalizedIndex === -1 || normalizedIndex >= normalizedNode.positions.length) continue
      index = normalizedNode.positions[normalizedIndex]
      const endPosition = normalizedNode.positions[Math.min(normalizedNode.positions.length - 1, normalizedIndex + target.length - 1)]
      length = endPosition - index + 1
    }
    const contextMatch = !context || normalizeFocusText(node.parentElement?.textContent || '').includes(normalizeFocusText(context.slice(0, 28)))
    candidates.push({ node, index, length, contextMatch })
  }
  return candidates.find(item => item.contextMatch) || candidates[0] || null
}

function normalizeFocusText(value, includePositions = false) {
  const text = String(value || '').toLowerCase().replace(/[耍厉虫丛—–]/g, char => ({ 耍: '要', 厉: '后', 虫: '中', 丛: '人', '—': '一', '–': '一' }[char]))
  let normalized = ''
  const positions = []
  ;[...text].forEach((char, index) => {
    if (/^[\p{L}\p{N}]$/u.test(char)) {
      normalized += char
      positions.push(index)
    }
  })
  return includePositions ? { text: normalized, positions } : normalized
}

function restoreGlobalFocusMarks() {
  const contentElement = contentRef.value
  const marks = chapter.value.focus_marks
  if (!contentElement || !marks) return

  contentElement.querySelectorAll('.admin-focus-note-layer, .admin-focus-note, .admin-focus-note-stack').forEach(element => element.remove())
  contentElement.classList.remove('has-admin-focus-notes')
  contentElement.style.removeProperty('--focus-note-content-height')
  contentElement.querySelectorAll('.admin-focus-text').forEach(element => {
    element.replaceWith(document.createTextNode(element.textContent || ''))
  })
  contentElement.normalize()

  for (const highlight of marks.highlights || []) {
    const match = findTextNode(highlight.text, highlight.context)
    if (!match) continue
    try {
      const range = document.createRange()
      range.setStart(match.node, match.index)
      range.setEnd(match.node, match.index + match.length)
      const span = document.createElement('span')
      span.className = 'admin-focus-text'
      span.title = '管理员标注重点'
      range.surroundContents(span)
    } catch {
      // 单条定位失败时保留原文，其他管理员重点仍继续显示。
    }
  }

  const anchoredGroups = []
  const chapterOnly = []
  for (const note of marks.notes || []) {
    const match = findTextNode(note.anchorText, note.context)
    if (!match) {
      chapterOnly.push(note)
      continue
    }
    const nearby = anchoredGroups.find(group => group.node === match.node && Math.abs(group.index - match.index) <= 48)
    if (nearby) nearby.notes.push(note)
    else anchoredGroups.push({ ...match, notes: [note] })
  }

  if (!anchoredGroups.length && !chapterOnly.length) return

  // 批注放入独立图层，不能插进 OCR 正文节点；否则块级批注会把一句话和引文拆成上下两段。
  const layer = document.createElement('div')
  layer.className = 'admin-focus-note-layer'
  layer.setAttribute('aria-label', '管理员重点批注')
  const entries = anchoredGroups.map(group => {
    const card = buildFocusNote(group.notes)
    layer.appendChild(card)
    return { card, anchor: group }
  })
  if (chapterOnly.length) {
    const card = buildFocusNote(chapterOnly)
    card.classList.add('chapter-level-focus-note')
    layer.appendChild(card)
    entries.unshift({ card, anchor: null })
  }

  contentElement.classList.add('has-admin-focus-notes')
  contentElement.appendChild(layer)
  layoutFocusNotes(contentElement, entries)
}

function layoutFocusNotes(contentElement, entries) {
  if (!window.matchMedia('(min-width: 1101px)').matches) return

  const contentRect = contentElement.getBoundingClientRect()
  const positioned = entries.map(entry => {
    let desiredTop = 0
    if (entry.anchor?.node?.isConnected) {
      try {
        const range = document.createRange()
        const start = Math.min(entry.anchor.index, entry.anchor.node.textContent.length)
        const end = Math.min(start + Math.max(entry.anchor.length, 1), entry.anchor.node.textContent.length)
        range.setStart(entry.anchor.node, start)
        range.setEnd(entry.anchor.node, end)
        desiredTop = Math.max(0, range.getBoundingClientRect().top - contentRect.top)
      } catch {
        desiredTop = 0
      }
    }
    return { ...entry, desiredTop }
  }).sort((left, right) => left.desiredTop - right.desiredTop)

  let nextTop = 0
  positioned.forEach(entry => {
    const top = Math.max(entry.desiredTop, nextTop)
    entry.card.style.top = `${top}px`
    nextTop = top + entry.card.offsetHeight + 10
  })
  contentElement.style.setProperty('--focus-note-content-height', `${Math.ceil(nextTop)}px`)
}

function buildFocusNote(notes) {
  const aside = document.createElement('span')
  aside.className = 'admin-focus-note'
  aside.setAttribute('role', 'note')
  aside.setAttribute('aria-label', '管理员重点批注')
  const uniqueLabels = [...new Set(notes.map(note => note.label).filter(Boolean))]
  uniqueLabels.forEach(label => {
    const item = document.createElement('span')
    item.className = 'admin-focus-note-item'
    item.textContent = label
    aside.appendChild(item)
  })
  return aside
}

async function handleMindmapClick(node) {
  if (node?.page && bookBaseUrl.value) {
    jumpToPdfPage(node.page)
    return
  }
  if (node?.target_id || node?.label) {
    await setViewMode('text')
    scrollToSection(node.target_id || node.label)
  }
}

function jumpToPdfPage(page, shouldScroll = true) {
  if (!bookBaseUrl.value || !page) return
  currentPdfPage.value = Number(page)
  bookUrl.value = `${bookBaseUrl.value}#page=${currentPdfPage.value}&view=FitH&toolbar=1&navpanes=0`
  viewMode.value = 'pdf'
  if (shouldScroll) nextTick(() => documentPanelRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function scrollToSection(label) {
  const contentElement = contentRef.value
  if (!contentElement) return

  const cleanLabel = String(label).replace(/[★●◆■（）()]/g, '').trim()
  const escapedLabel = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(cleanLabel) : cleanLabel
  const byId = contentElement.querySelector(`#${escapedLabel}`)
  if (byId) return revealSection(byId)

  const candidates = contentElement.querySelectorAll('[id], h1, h2, h3, h4, strong')
  for (const element of candidates) {
    const text = element.textContent.trim()
    if (element.id?.includes(cleanLabel) || text.includes(cleanLabel) || cleanLabel.includes(text)) {
      revealSection(element)
      return
    }
  }
}

function revealSection(element) {
  element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  element.classList.add('section-flash')
  setTimeout(() => element.classList.remove('section-flash'), 1800)
}

function handleTextSelect() {
  setTimeout(() => {
    const selection = window.getSelection()
    const contentElement = contentRef.value
    if (!selection || !selection.toString().trim() || !contentElement?.contains(selection.anchorNode)) {
      showToolbar.value = false
      return
    }

    const rect = selection.getRangeAt(0).getBoundingClientRect()
    const containerRect = contentElement.getBoundingClientRect()
    toolbarStyle.top = `${rect.top - containerRect.top - 46}px`
    toolbarStyle.left = `${Math.max(8, rect.left - containerRect.left + rect.width / 2 - 82)}px`
    showToolbar.value = true
  }, 10)
}

function handleContentClick(event) {
  const target = event.target
  const pageButton = target.closest?.('.heading-page-link')
  if (pageButton) {
    jumpToPdfPage(pageButton.dataset.pdfPage)
    return
  }
  if (target.classList.contains('hl-green') || target.classList.contains('hl-yellow')) {
    activeHighlightEl = target
    const rect = target.getBoundingClientRect()
    const containerRect = contentRef.value.getBoundingClientRect()
    eraseToolbarStyle.top = `${rect.top - containerRect.top - 42}px`
    eraseToolbarStyle.left = `${Math.max(8, rect.left - containerRect.left + rect.width / 2 - 50)}px`
    showEraseToolbar.value = true
    showToolbar.value = false
  } else {
    showEraseToolbar.value = false
    activeHighlightEl = null
  }
}

async function addHighlight(type) {
  const selection = window.getSelection()
  if (!selection?.toString().trim()) return

  const range = selection.getRangeAt(0)
  const text = selection.toString()
  const className = type === 'highlight_green' ? 'hl-green' : 'hl-yellow'

  try {
    const span = document.createElement('span')
    span.className = className
    span.appendChild(range.extractContents())
    range.insertNode(span)

    const { data } = await api.post('/api/annotations/highlight', {
      chapter_id: Number(chapterId),
      type,
      content: text,
      position_data: { text, className }
    })
    chapter.value.annotations = [
      ...(chapter.value.annotations || []),
      { id: data.id, type, content: text }
    ]
  } catch {
    // 保留当前阅读状态；网络恢复后用户仍可重新标记。
  }

  showToolbar.value = false
  selection.removeAllRanges()
}

async function removeHighlight() {
  if (!activeHighlightEl) return
  const text = activeHighlightEl.textContent
  const parent = activeHighlightEl.parentNode
  parent.replaceChild(document.createTextNode(text), activeHighlightEl)
  parent.normalize()

  const matches = chapter.value.annotations?.filter(item => item.type !== 'note' && item.content === text) || []
  try {
    await Promise.all(matches.map(item => api.delete(`/api/annotations/highlight/${item.id}`)))
    chapter.value.annotations = chapter.value.annotations?.filter(item => !matches.includes(item)) || []
  } catch {
    // 界面先完成擦除，避免打断阅读。
  }

  showEraseToolbar.value = false
  activeHighlightEl = null
}

function restoreHighlights(annotations) {
  const contentElement = contentRef.value
  if (!contentElement || !annotations.length) return

  for (const annotation of annotations) {
    if (!annotation.content || annotation.content.length < 2) continue
    const className = annotation.type === 'highlight_green' ? 'hl-green' : 'hl-yellow'
    const searchText = annotation.content.substring(0, 20)
    const walker = document.createTreeWalker(contentElement, NodeFilter.SHOW_TEXT)

    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.parentElement?.closest('.hl-green, .hl-yellow')) continue
      const index = node.textContent.indexOf(searchText)
      if (index === -1) continue

      try {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, Math.min(index + annotation.content.length, node.textContent.length))
        const span = document.createElement('span')
        span.className = className
        range.surroundContents(span)
      } catch {
        // 跨节点的旧标记保持原文，不影响正文显示。
      }
      break
    }
  }
}

function logout() {
  authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.page-wrapper {
  min-height: 100vh;
  background: #f4f6fa;
  color: #202532;
}

.top-bar {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64px;
  padding: 0 32px;
  background: rgba(255, 255, 255, 0.96);
  border-bottom: 1px solid #e7eaf0;
  box-shadow: 0 2px 12px rgba(37, 45, 65, 0.05);
  backdrop-filter: blur(10px);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: #222733;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.brand-mark { width: 24px; height: 24px; }
.user-info { display: flex; align-items: center; gap: 14px; }
.user-name { max-width: 180px; overflow: hidden; color: #5c6370; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.btn-outline { padding: 7px 16px; border: 1px solid #d9dde5; border-radius: 8px; background: #fff; color: #363c49; cursor: pointer; transition: 0.2s ease; }
.btn-outline:hover { border-color: #727fee; color: #5665df; }

.detail-content { width: min(1540px, calc(100% - 40px)); margin: 0 auto; padding: 24px 0 44px; }
.state-card { padding: 70px 24px; border: 1px solid #e5e8ef; border-radius: 16px; background: #fff; color: #747b89; text-align: center; }
.error-state p { margin-bottom: 18px; color: #b54747; }
.btn-primary { padding: 9px 18px; border: 0; border-radius: 8px; background: #6574e8; color: #fff; cursor: pointer; }

.breadcrumb { margin-bottom: 15px; }
.breadcrumb button { display: inline-flex; align-items: center; gap: 5px; padding: 4px 0; border: 0; background: transparent; color: #606dda; font-size: 14px; cursor: pointer; }
.breadcrumb svg { width: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }

.chapter-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 22px; }
.eyebrow { margin-bottom: 5px; color: #717ae0; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.chapter-heading h1 { color: #1f2430; font-family: "Songti SC", SimSun, serif; font-size: clamp(24px, 2.3vw, 34px); font-weight: 700; line-height: 1.25; }
.source-badge { flex: 0 0 auto; padding: 6px 11px; border: 1px solid #dfe3f8; border-radius: 999px; background: #f4f5ff; color: #606bd1; font-size: 12px; font-weight: 600; }

.mindmap-section { margin-bottom: 20px; overflow: hidden; border: 1px solid #e4e7ee; border-radius: 12px; background: #fff; }
.mindmap-section summary { display: flex; align-items: center; gap: 9px; padding: 13px 17px; color: #3a4050; font-size: 14px; font-weight: 650; cursor: pointer; list-style: none; }
.mindmap-section summary::-webkit-details-marker { display: none; }
.summary-icon { display: inline-flex; width: 23px; height: 23px; align-items: center; justify-content: center; border-radius: 6px; background: #eef0ff; color: #6673dc; }
.summary-icon svg { width: 16px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.summary-hint { margin-left: auto; color: #9ba1ad; font-size: 12px; font-weight: 400; }
.mindmap-section[open] .summary-hint { font-size: 0; }
.mindmap-section[open] .summary-hint::after { content: "点击收起"; font-size: 12px; }
.mindmap-container { min-height: 180px; padding: 18px; overflow-x: auto; border-top: 1px solid #edf0f5; }

.study-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(320px, 390px); align-items: start; gap: 22px; }
.document-panel, .notes-panel { min-width: 0; border: 1px solid #e3e6ed; border-radius: 14px; background: #fff; box-shadow: 0 8px 24px rgba(34, 42, 60, 0.055); }
.document-panel { overflow: hidden; }
.notes-panel { position: sticky; top: 84px; padding-bottom: 12px; overflow: hidden; }
.panel-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 18px; border-bottom: 1px solid #e8eaf0; }
.panel-title { display: flex; min-width: 0; align-items: center; gap: 10px; }
.panel-title h2 { margin: 0; color: #252a35; font-size: 17px; font-weight: 700; }
.panel-title p { margin-top: 3px; overflow: hidden; color: #8a909d; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.title-icon { display: inline-flex; flex: 0 0 auto; width: 30px; height: 30px; align-items: center; justify-content: center; border-radius: 8px; }
.title-icon svg { width: 19px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.book-icon { background: #eef0ff; color: #6471dc; }
.note-icon { background: #fff1ed; color: #e86c4e; }

.view-switch { display: inline-flex; flex: 0 0 auto; padding: 3px; border-radius: 9px; background: #f0f2f6; }
.view-switch button { padding: 7px 11px; border: 0; border-radius: 7px; background: transparent; color: #707785; font-size: 12px; cursor: pointer; }
.view-switch button.active { background: #fff; color: #4e5fd1; box-shadow: 0 1px 5px rgba(35, 42, 60, 0.12); font-weight: 650; }

.pdf-viewer-wrap { min-height: 76vh; background: #dfe2e7; }
.pdf-viewer { display: block; width: 100%; height: max(76vh, 680px); border: 0; background: #dfe2e7; }
.pdf-state { display: grid; min-height: 680px; place-content: center; gap: 14px; padding: 30px; color: #727986; text-align: center; }
.pdf-error { color: #a54d4d; }
.pdf-footer { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 10px 15px; border-top: 1px solid #d9dce2; background: #f8f9fb; color: #858b97; font-size: 11px; }
.pdf-footer a { color: #5868dc; font-weight: 600; }

.text-view { position: relative; padding: clamp(20px, 4vw, 48px); }
.text-mode-tip { margin-bottom: 22px; padding: 11px 13px; border: 1px solid #e5e8f6; border-radius: 8px; background: #f7f8ff; color: #6f7690; font-size: 12px; line-height: 1.6; }
.chapter-body { position: relative; min-height: var(--focus-note-content-height, 0); color: #272727; font-family: "Songti SC", STSong, SimSun, serif; font-size: 17px; line-height: 2; overflow-wrap: anywhere; }
.chapter-body.has-admin-focus-notes { padding-right: 280px; }
.chapter-body :deep(h1), .chapter-body :deep(h2), .chapter-body :deep(h3), .chapter-body :deep(h4) { margin: 1.7em 0 0.8em; color: #171717; font-family: "Songti SC", STSong, SimSun, serif; line-height: 1.45; scroll-margin-top: 92px; }
.chapter-body :deep(h1) { padding-bottom: 0.45em; border-bottom: 2px solid #252525; font-size: 1.75em; text-align: center; }
.chapter-body :deep(h2) { font-size: 1.42em; }
.chapter-body :deep(h3) { font-size: 1.2em; }
.chapter-body :deep(p) { margin: 0.55em 0; text-align: justify; text-indent: 2em; }
.chapter-body :deep(.reading-content) { max-width: 940px; margin: 0 auto; }
.chapter-body :deep(.reading-chapter-header) { margin-bottom: 32px; padding-bottom: 24px; border-bottom: 1px solid #dadde4; text-align: center; }
.chapter-body :deep(.reading-chapter-header span) { color: #6875dc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 12px; font-weight: 750; letter-spacing: .13em; }
.chapter-body :deep(.reading-chapter-header h2) { margin: 7px 0 0; font-size: clamp(26px, 3.2vw, 36px); }
.chapter-body :deep(.chapter-keypoints) { margin: 0 0 38px; padding: 20px 24px; border: 1px solid #e4d89d; border-radius: 12px; background: #fffbeb; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
.chapter-body :deep(.chapter-keypoints h3) { margin: 0 0 11px; color: #69531b; font-size: 16px; }
.chapter-body :deep(.chapter-keypoints ul) { display: grid; gap: 7px; margin: 0; padding-left: 1.35em; color: #5d5542; font-size: 14px; line-height: 1.7; }
.chapter-body :deep(.chapter-keypoints li::marker) { color: #d2a625; }
.chapter-body :deep(.chapter-section-index) { margin: 0 0 36px; padding: 18px 20px; border: 1px solid #e2e6f3; border-radius: 12px; background: #f8f9fd; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
.chapter-body :deep(.chapter-section-index h3) { margin: 0 0 12px; color: #444c61; font-size: 15px; }
.chapter-body :deep(.chapter-section-index > div) { display: flex; flex-wrap: wrap; gap: 9px; }
.chapter-body :deep(.chapter-section-index .heading-page-link) { display: inline-flex; align-items: center; gap: 7px; padding: 7px 10px; border-radius: 8px; background: #fff; font-size: 12px; }
.chapter-body :deep(.chapter-section-index .heading-page-link small) { color: #7b85d7; font-size: 10px; white-space: nowrap; }
.chapter-body :deep(h3[data-pdf-page]) { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 2.4em; padding: 0 0 10px; border-bottom: 1px solid #dfe2e8; }
.chapter-body :deep(.heading-page-link) { flex: 0 0 auto; padding: 5px 9px; border: 1px solid #d9def8; border-radius: 999px; background: #f4f6ff; color: #5e6ddb; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 10px; font-weight: 650; cursor: pointer; }
.chapter-body :deep(.heading-page-link:hover) { border-color: #7885e8; background: #edf0ff; }
.chapter-body :deep(.original-figure-note) { display: flex; align-items: flex-start; gap: 10px; margin: 20px 0; padding: 14px 16px; border: 1px dashed #cfd4e7; border-radius: 10px; background: #f8f9fc; color: #757d8c; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 13px; }
.chapter-body :deep(.original-figure-note p) { margin: 0; text-align: left; text-indent: 0; }
.chapter-body :deep(img) { display: block; max-width: 100%; height: auto; margin: 22px auto; }
.chapter-body :deep(table) { width: 100%; margin: 24px 0; border-collapse: collapse; font-family: inherit; font-size: 0.88em; line-height: 1.55; }
.chapter-body :deep(th), .chapter-body :deep(td) { padding: 8px 10px; border: 1px solid #777; vertical-align: top; }
.chapter-body :deep(th) { background: #f0f0f0; font-weight: 700; }
.chapter-body :deep(blockquote) { margin: 20px 0; padding: 13px 18px; border-left: 3px solid #717de1; background: #f7f7f7; color: #555; }
.chapter-body :deep(.section-flash) { animation: section-flash 1.8s ease; }
.chapter-body :deep(.admin-focus-text) { padding: 0 0.08em; border-bottom: 2px solid #d92d20; background: linear-gradient(transparent 72%, #ffe0dc 72%); color: #b42318; font-weight: 600; }
.chapter-body :deep(.admin-focus-note-layer) { position: absolute; z-index: 2; top: 0; right: 0; width: 252px; min-height: 100%; pointer-events: none; }
.chapter-body :deep(.admin-focus-note) { position: absolute; right: 0; display: block; width: 252px; margin: 0; padding: 10px 13px; border: 1px solid #f3b8b2; border-left: 4px solid #d92d20; border-radius: 8px; background: #fff7f6; color: #b42318; box-shadow: 0 3px 10px rgba(180, 35, 24, 0.06); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 13px; font-weight: 650; line-height: 1.6; text-align: left; text-indent: 0; pointer-events: auto; }
.chapter-body :deep(.admin-focus-note-item) { display: block; }
.chapter-body :deep(.admin-focus-note-item + .admin-focus-note-item) { margin-top: 5px; padding-top: 5px; border-top: 1px dashed #f0b6b0; }

@keyframes section-flash { 0%, 45% { background: #fff0b8; } 100% { background: transparent; } }

@media (max-width: 1100px) {
  .chapter-body { min-height: 0; }
  .chapter-body.has-admin-focus-notes { padding-right: 0; }
  .chapter-body :deep(.admin-focus-note-layer) { position: static; display: grid; width: 100%; min-height: 0; gap: 9px; margin-top: 28px; }
  .chapter-body :deep(.admin-focus-note) { position: static; width: 100%; }
}

.highlight-toolbar { position: absolute; z-index: 50; display: flex; gap: 6px; padding: 6px; border-radius: 8px; background: #272b33; box-shadow: 0 6px 16px rgba(0,0,0,0.2); }
.hl-btn { padding: 5px 9px; border: 0; border-radius: 5px; color: #fff; font-size: 11px; cursor: pointer; }
.hl-btn.green { background: #2c9c63; }
.hl-btn.yellow { background: #d79218; }
.hl-btn.erase-btn { background: #d85656; }

.note-header { min-height: 66px; }
.save-status { flex: 0 0 auto; color: #7d8490; font-size: 11px; }
.save-status.saved { color: #2d9560; }
.save-status.error { color: #c64e4e; }
.note-editor-shell { margin: 14px; overflow: hidden; border: 1px solid #dfe2e8; border-radius: 10px; background: #fff; }
.note-editor-shell :deep(.ql-toolbar.ql-snow) { display: flex; flex-wrap: wrap; gap: 1px; padding: 7px; border: 0; border-bottom: 1px solid #e5e7ec; background: #f8f9fb; }
.note-editor-shell :deep(.ql-toolbar.ql-snow .ql-formats) { display: inline-flex; align-items: center; margin-right: 5px; }
.note-editor-shell :deep(.ql-toolbar button), .note-editor-shell :deep(.ql-toolbar .ql-picker-label) { border-radius: 5px; }
.note-editor-shell :deep(.ql-toolbar button:hover), .note-editor-shell :deep(.ql-toolbar button.ql-active), .note-editor-shell :deep(.ql-toolbar .ql-picker-label:hover) { background: #eceffd; }
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-label:not([data-value])::before),
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-item:not([data-value])::before) { content: "正文" !important; }
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-label[data-value="1"]::before),
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-item[data-value="1"]::before) { content: "标题 1" !important; }
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-label[data-value="2"]::before),
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-item[data-value="2"]::before) { content: "标题 2" !important; }
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-label[data-value="3"]::before),
.note-editor-shell :deep(.ql-picker.ql-header .ql-picker-item[data-value="3"]::before) { content: "标题 3" !important; }
.note-editor-shell :deep(.ql-container.ql-snow) { border: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 14px; }
.note-editor-shell :deep(.ql-editor) { min-height: 340px; max-height: calc(100vh - 280px); padding: 16px; color: #303540; line-height: 1.75; overflow-y: auto; }
.note-editor-shell :deep(.ql-editor.ql-blank::before) { left: 16px; color: #a3a8b2; font-style: normal; }
.note-footer { display: flex; justify-content: space-between; gap: 10px; padding: 0 15px; color: #9ba0aa; font-size: 10px; }

.practice-entry { display: flex; justify-content: center; margin-top: 30px; }
.btn-practice { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border: 0; border-radius: 10px; background: #6573e8; color: #fff; font-size: 14px; font-weight: 650; cursor: pointer; box-shadow: 0 8px 20px rgba(101,115,232,0.24); }
.btn-practice svg { width: 18px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.btn-practice:hover { background: #5665dc; }

@media (max-width: 1120px) {
  .study-layout { grid-template-columns: minmax(0, 1fr) minmax(300px, 34vw); gap: 16px; }
  .detail-content { width: min(100% - 28px, 1400px); }
  .document-header { align-items: flex-start; flex-direction: column; }
}

@media (max-width: 840px) {
  .top-bar { min-height: 58px; padding: 0 16px; }
  .brand { font-size: 16px; }
  .brand-mark { width: 22px; }
  .user-name { display: none; }
  .detail-content { width: calc(100% - 20px); padding-top: 16px; }
  .chapter-heading { align-items: flex-start; }
  .source-badge { display: none; }
  .study-layout { grid-template-columns: 1fr; }
  .notes-panel { position: static; }
  .panel-header.document-header { align-items: stretch; }
  .view-switch { align-self: flex-start; }
  .pdf-viewer { height: 72vh; min-height: 520px; }
  .pdf-state { min-height: 520px; }
  .note-editor-shell :deep(.ql-editor) { min-height: 260px; max-height: 55vh; }
}

@media (max-width: 520px) {
  .top-bar { padding: 0 12px; }
  .brand span { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .btn-outline { padding: 6px 10px; font-size: 12px; }
  .chapter-heading h1 { font-size: 23px; }
  .panel-header { padding: 13px; }
  .panel-title p { max-width: 245px; }
  .view-switch { width: 100%; }
  .view-switch button { flex: 1; }
  .pdf-viewer { height: 68vh; min-height: 430px; }
  .pdf-footer { align-items: flex-start; flex-direction: column; gap: 5px; }
  .text-view { padding: 18px 15px; }
  .chapter-body { font-size: 16px; line-height: 1.9; }
  .chapter-body :deep(.chapter-keypoints) { padding: 16px; }
  .chapter-body :deep(.chapter-section-index) { padding: 15px; }
  .chapter-body :deep(.chapter-section-index .heading-page-link) { width: 100%; justify-content: space-between; text-align: left; }
  .chapter-body :deep(.admin-focus-note) { width: 100%; }
  .chapter-body :deep(h3[data-pdf-page]) { align-items: flex-start; flex-direction: column; }
  .note-editor-shell { margin: 10px; }
  .note-editor-shell :deep(.ql-toolbar.ql-snow) { max-height: 116px; overflow-y: auto; }
  .note-footer { padding: 0 11px; }
}
</style>

<style>
.hl-green { padding: 1px 2px; border-radius: 2px; background-color: #d4efdf; }
.hl-yellow { padding: 1px 2px; border-radius: 2px; background-color: #fef2b8; }
</style>
