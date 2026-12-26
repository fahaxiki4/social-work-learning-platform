<template>
  <div class="login-page">
    <div class="login-container">
      <div class="login-header">
        <h1>📚 社会工作学习平台</h1>
        <p>系统化学习社会工作实务与原理</p>
      </div>
      <form @submit.prevent="handleLogin" class="login-form">
        <div class="form-group">
          <label>用户名</label>
          <input v-model="username" type="text" placeholder="请输入用户名" required />
        </div>
        <div class="form-group">
          <label>密码</label>
          <input v-model="password" type="password" placeholder="请输入密码" required />
        </div>
        <p v-if="error" class="error-msg">{{ error }}</p>
        <button type="submit" class="btn-primary" :disabled="loading">
          {{ loading ? '登录中...' : '登 录' }}
        </button>
        <p class="hint">请输入管理员分配的账号密码</p>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function handleLogin() {
  error.value = ''
  loading.value = true
  try {
    const user = await authStore.login(username.value, password.value)
    router.push(user.role === 'admin' ? '/admin' : '/')
  } catch (e) {
    error.value = e.response?.data?.message || '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}
.login-container {
  background: white;
  border-radius: 16px;
  padding: 48px;
  width: 400px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
}
.login-header { text-align: center; margin-bottom: 32px; }
.login-header h1 { font-size: 24px; margin-bottom: 8px; }
.login-header p { color: #666; }
.form-group { margin-bottom: 20px; }
.form-group label { display: block; margin-bottom: 6px; font-weight: 500; color: #333; }
.form-group input {
  width: 100%; padding: 12px 16px; border: 1px solid #ddd;
  border-radius: 8px; font-size: 14px; box-sizing: border-box;
  transition: border-color 0.3s;
}
.form-group input:focus { border-color: #667eea; outline: none; }
.btn-primary {
  width: 100%; padding: 14px; background: #667eea; color: white;
  border: none; border-radius: 8px; font-size: 16px; cursor: pointer;
  transition: background 0.3s;
}
.btn-primary:hover { background: #5a6fd6; }
.btn-primary:disabled { background: #aaa; cursor: not-allowed; }
.error-msg { color: #e74c3c; font-size: 14px; margin-bottom: 12px; }
.hint { text-align: center; color: #999; font-size: 12px; margin-top: 16px; }
</style>
