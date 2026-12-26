<template>
  <div class="page-wrapper">
    <header class="top-bar">
      <button class="brand" type="button" @click="router.push('/')">
        <svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="3" width="11" height="11" rx="2" fill="#55c57a"/><rect x="14" y="6" width="11" height="11" rx="2" fill="#6c7ce7"/><rect x="7" y="14" width="11" height="11" rx="2" fill="#f4c15d"/><rect x="15" y="15" width="8" height="8" rx="1.5" fill="#ef6f7b"/></svg>
        <span>章节选择题练习</span>
      </button>
      <button type="button" class="back-button" @click="router.back()">返回章节</button>
    </header>

    <main class="practice-content">
      <section class="practice-heading">
        <div><p>章节题库</p><h1>选择题练习</h1><span>系统从当前章及已学章节随机抽取 10 道题。</span></div>
        <div class="bank-count"><strong>{{ allQuestions.length }}</strong><span>本章题目</span></div>
      </section>

      <div v-if="loading" class="state-card">正在加载题目...</div>
      <div v-else-if="errorMessage" class="state-card error-state"><p>{{ errorMessage }}</p><button type="button" @click="loadData">重新加载</button></div>

      <template v-else>
        <div class="practice-toolbar">
          <span>当前第 <strong>{{ currentIndex + 1 }}</strong> / {{ questions.length }} 题</span>
          <div>
            <button type="button" class="secondary-button" @click="toggleAllQuestions">{{ showAllMode ? '返回随机练习' : `查看本章全部（${allQuestions.length}）` }}</button>
            <button type="button" class="refresh-button" @click="refreshQuestions">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6.1 8a7 7 0 0 1 11.4-1.5L20 9M4 15l2.5 2.5A7 7 0 0 0 17.9 16"/></svg>换一组
            </button>
          </div>
        </div>

        <section v-if="!showAllMode && currentQuestion.id" class="question-card">
          <div class="question-stem"><span>{{ currentIndex + 1 }}</span><p>{{ currentQuestion.stem }}</p><small v-if="currentQuestion.exam_year">{{ currentQuestion.exam_year }}</small></div>
          <div class="options">
            <button v-for="opt in ['A','B','C','D']" :key="opt" type="button" :class="getOptionClass(opt)" @click="selectAnswer(opt)">
              <span class="option-letter">{{ opt }}</span><span>{{ currentQuestion[`option_${opt.toLowerCase()}`] }}</span>
              <svg v-if="answered && opt === currentQuestion.correct_answer" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
              <svg v-else-if="answered && opt === selectedAnswer" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>
            </button>
          </div>
          <div v-if="answered" class="explanation"><strong>正确答案：{{ currentQuestion.correct_answer }}</strong><p v-if="currentQuestion.explanation">{{ currentQuestion.explanation }}</p></div>
          <footer><button type="button" :disabled="currentIndex === 0" @click="prevQuestion">上一题</button><button type="button" :disabled="currentIndex === questions.length - 1" @click="nextQuestion">下一题</button></footer>
        </section>

        <section v-else-if="showAllMode" class="all-questions">
          <article v-for="(question, index) in allQuestions" :key="question.id">
            <div class="all-question-title"><span>{{ index + 1 }}</span><p>{{ question.stem }}</p></div>
            <details><summary>查看答案与解析</summary><strong>正确答案：{{ question.correct_answer }}</strong><p>{{ question.explanation || '暂无解析' }}</p></details>
          </article>
          <p v-if="!allQuestions.length" class="empty-hint">本章暂时没有题目。</p>
        </section>

        <p v-else class="state-card">当前范围暂时没有题目。</p>
      </template>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../../utils/api'

const route = useRoute(); const router = useRouter(); const chapterId = route.params.chapterId
const questions = ref([]); const allQuestions = ref([]); const currentIndex = ref(0)
const selectedAnswer = ref(null); const answered = ref(false); const showAllMode = ref(false)
const loading = ref(true); const errorMessage = ref('')
const currentQuestion = computed(() => questions.value[currentIndex.value] || {})

onMounted(loadData)

async function loadData() {
  loading.value = true; errorMessage.value = ''
  try {
    const [randomResponse, allResponse] = await Promise.all([api.get(`/api/questions/practice/${chapterId}`), api.get(`/api/questions/all/${chapterId}`)])
    questions.value = randomResponse.data; allQuestions.value = allResponse.data; resetQuestion()
  } catch (error) { errorMessage.value = error.response?.data?.message || '题目加载失败，请稍后重试。' }
  finally { loading.value = false }
}
async function refreshQuestions() { const { data } = await api.get(`/api/questions/practice/${chapterId}`); questions.value = data; showAllMode.value = false; resetQuestion() }
function resetQuestion() { currentIndex.value = 0; selectedAnswer.value = null; answered.value = false }
function toggleAllQuestions() { showAllMode.value = !showAllMode.value; window.scrollTo({ top: 0, behavior: 'smooth' }) }
function selectAnswer(opt) { if (answered.value) return; selectedAnswer.value = opt; answered.value = true; api.post('/api/questions/record', { question_id: currentQuestion.value.id, selected_answer: opt, is_correct: opt === currentQuestion.value.correct_answer ? 1 : 0 }).catch(() => {}) }
function getOptionClass(opt) { if (!answered.value) return ''; if (opt === currentQuestion.value.correct_answer) return 'correct'; if (opt === selectedAnswer.value) return 'wrong'; return 'dimmed' }
function nextQuestion() { if (currentIndex.value < questions.value.length - 1) { currentIndex.value += 1; selectedAnswer.value = null; answered.value = false } }
function prevQuestion() { if (currentIndex.value > 0) { currentIndex.value -= 1; selectedAnswer.value = null; answered.value = false } }
</script>

<style scoped>
.page-wrapper{min-height:100vh;background:#f4f6fa;color:#252b38}.top-bar{position:sticky;top:0;z-index:10;display:flex;min-height:64px;align-items:center;justify-content:space-between;padding:0 32px;border-bottom:1px solid #e5e8ee;background:rgba(255,255,255,.97);box-shadow:0 2px 12px rgba(37,45,65,.05)}.brand{display:inline-flex;align-items:center;gap:10px;border:0;background:transparent;color:#232936;font-size:18px;font-weight:750;cursor:pointer}.brand svg{width:24px}.back-button{padding:8px 15px;border:1px solid #d9dde5;border-radius:8px;background:#fff;color:#464d5a;cursor:pointer}.practice-content{width:min(880px,calc(100% - 32px));margin:0 auto;padding:40px 0 64px}.practice-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:26px}.practice-heading p{margin-bottom:6px;color:#6574e8;font-size:12px;font-weight:750;letter-spacing:.12em}.practice-heading h1{margin:0 0 8px;font-size:30px}.practice-heading>div>span{color:#818895;font-size:13px}.bank-count{display:flex;min-width:108px;flex-direction:column;align-items:center;padding:13px 17px;border:1px solid #dfe3f8;border-radius:12px;background:#f7f8ff;color:#6574df}.bank-count strong{font-size:22px}.bank-count span{font-size:11px}.practice-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:15px;color:#777f8d;font-size:13px}.practice-toolbar>div{display:flex;gap:8px}.practice-toolbar button{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:8px;cursor:pointer}.practice-toolbar svg{width:15px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:2}.secondary-button{border:1px solid #dce0e8;background:#fff;color:#596171}.refresh-button{border:0;background:#6574e8;color:#fff}.question-card,.all-questions article,.state-card{border:1px solid #e3e6ed;border-radius:16px;background:#fff;box-shadow:0 8px 26px rgba(39,48,70,.055)}.question-card{padding:clamp(22px,4vw,34px)}.question-stem{display:grid;grid-template-columns:34px 1fr auto;align-items:start;gap:10px;margin-bottom:24px;font-size:17px;line-height:1.75}.question-stem>span,.all-question-title>span{display:grid;width:29px;height:29px;place-items:center;border-radius:8px;background:#eef0ff;color:#5e6dde;font-size:13px;font-weight:750}.question-stem p{margin:0}.question-stem small{padding:3px 7px;border-radius:999px;background:#fff5dc;color:#a87317;font-size:10px}.options{display:grid;gap:10px}.options button{display:grid;grid-template-columns:34px 1fr 20px;align-items:center;gap:10px;padding:13px 15px;border:1px solid #e0e3e9;border-radius:10px;background:#fff;color:#3a414d;font-size:14px;text-align:left;cursor:pointer;transition:.15s}.options button:hover{border-color:#8591e9;background:#f8f9ff}.option-letter{display:grid;width:28px;height:28px;place-items:center;border-radius:50%;background:#f0f2f6;color:#59616f;font-weight:700}.options svg{width:19px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:2}.options button.correct{border-color:#77c69c;background:#eefaf4;color:#28794e}.options button.wrong{border-color:#e59a9a;background:#fff3f3;color:#ad4242}.options button.dimmed{opacity:.58}.explanation{margin-top:20px;padding:16px 18px;border-left:3px solid #6574e8;border-radius:7px;background:#f6f7ff;color:#555d6d;font-size:14px;line-height:1.7}.explanation strong{color:#4f5ecc}.explanation p{margin:7px 0 0}.question-card footer{display:flex;justify-content:space-between;margin-top:24px}.question-card footer button{padding:9px 18px;border:1px solid #d9dde5;border-radius:8px;background:#fff;color:#4d5562;cursor:pointer}.question-card footer button:disabled{cursor:not-allowed;opacity:.4}.all-questions{display:grid;gap:12px}.all-questions article{padding:20px 22px}.all-question-title{display:grid;grid-template-columns:30px 1fr;gap:10px;line-height:1.7}.all-question-title p{margin:0}.all-questions details{margin:13px 0 0 40px;padding:10px 12px;border-radius:8px;background:#f7f8fb;color:#596170;font-size:13px;line-height:1.65}.all-questions summary{color:#5e6dd7;cursor:pointer}.all-questions details strong{display:block;margin-top:9px}.all-questions details p{margin:5px 0 0}.state-card{padding:58px 24px;color:#747b89;text-align:center}.error-state p{margin-bottom:15px;color:#b54747}.error-state button{padding:9px 17px;border:0;border-radius:8px;background:#6574e8;color:#fff}.empty-hint{text-align:center;color:#8b929f}
@media(max-width:640px){.top-bar{min-height:58px;padding:0 14px}.brand{font-size:16px}.brand svg{width:22px}.practice-content{width:calc(100% - 20px);padding-top:24px}.practice-heading{align-items:flex-start}.practice-heading h1{font-size:25px}.bank-count{min-width:80px;padding:9px}.practice-toolbar{align-items:flex-start;flex-direction:column}.practice-toolbar>div{width:100%}.practice-toolbar button{flex:1;justify-content:center}.question-stem{grid-template-columns:30px 1fr;font-size:16px}.question-stem small{grid-column:2}.question-card{padding:18px 15px}.all-questions article{padding:17px 14px}.all-questions details{margin-left:0}}
</style>
