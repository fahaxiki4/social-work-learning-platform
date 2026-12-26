<template>
  <div class="admin-wrapper">
    <aside class="sidebar">
      <h2>🔧 管理后台</h2>
      <nav>
        <a class="nav-item" @click="$router.push('/admin')">📚 课程/章节管理</a>
        <a class="nav-item" @click="$router.push('/admin/questions')">📝 题库管理</a>
        <a class="nav-item" @click="$router.push('/admin/cases')">📋 案例分析管理</a>
        <a class="nav-item active">👤 用户管理</a>
      </nav>
    </aside>
    <main class="admin-content">
      <div class="page-header">
        <h2>用户管理</h2>
        <button @click="showAddForm = true" class="btn-add">+ 新增用户</button>
      </div>

      <div class="user-list">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>用户名</th>
              <th>昵称</th>
              <th>角色</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td>{{ u.id }}</td>
              <td>{{ u.username }}</td>
              <td>{{ u.nickname }}</td>
              <td><span class="role-tag" :class="u.role">{{ u.role === 'admin' ? '管理员' : '学生' }}</span></td>
              <td>{{ u.created_at?.substring(0, 10) }}</td>
              <td>
                <button @click="openChangePassword(u)" class="btn-edit">改密码</button>
                <button @click="deleteUser(u)" class="btn-del" :disabled="u.username === 'admin'">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 新增用户弹窗 -->
      <div v-if="showAddForm" class="modal-overlay" @click.self="showAddForm = false">
        <div class="modal">
          <h3>新增用户</h3>
          <div class="form-group">
            <label>用户名</label>
            <input v-model="addForm.username" placeholder="请输入用户名" />
          </div>
          <div class="form-group">
            <label>密码</label>
            <input v-model="addForm.password" type="password" placeholder="请输入密码" />
          </div>
          <div class="form-group">
            <label>昵称</label>
            <input v-model="addForm.nickname" placeholder="可选" />
          </div>
          <div class="form-group">
            <label>角色</label>
            <select v-model="addForm.role">
              <option value="user">学生</option>
              <option value="admin">管理员</option>
            </select>
          </div>
          <p v-if="formError" class="error-msg">{{ formError }}</p>
          <div class="modal-actions">
            <button @click="createUser" class="btn-save">创建</button>
            <button @click="showAddForm = false" class="btn-cancel">取消</button>
          </div>
        </div>
      </div>

      <!-- 修改密码弹窗 -->
      <div v-if="showPwdForm" class="modal-overlay" @click.self="showPwdForm = false">
        <div class="modal">
          <h3>修改密码 - {{ pwdTarget?.username }}</h3>
          <div class="form-group">
            <label>新密码</label>
            <input v-model="newPassword" type="password" placeholder="请输入新密码" />
          </div>
          <p v-if="formError" class="error-msg">{{ formError }}</p>
          <div class="modal-actions">
            <button @click="changePassword" class="btn-save">确认修改</button>
            <button @click="showPwdForm = false" class="btn-cancel">取消</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '../../utils/api'

const users = ref([])
const showAddForm = ref(false)
const showPwdForm = ref(false)
const pwdTarget = ref(null)
const newPassword = ref('')
const formError = ref('')
const addForm = ref({ username: '', password: '', nickname: '', role: 'user' })

onMounted(() => loadUsers())

async function loadUsers() {
  const { data } = await api.get('/api/admin/users')
  users.value = data
}

async function createUser() {
  formError.value = ''
  if (!addForm.value.username || !addForm.value.password) {
    formError.value = '用户名和密码不能为空'
    return
  }
  try {
    await api.post('/api/admin/user', addForm.value)
    showAddForm.value = false
    addForm.value = { username: '', password: '', nickname: '', role: 'user' }
    loadUsers()
  } catch (e) {
    formError.value = e.response?.data?.message || '创建失败'
  }
}

function openChangePassword(user) {
  pwdTarget.value = user
  newPassword.value = ''
  formError.value = ''
  showPwdForm.value = true
}

async function changePassword() {
  formError.value = ''
  if (!newPassword.value) { formError.value = '密码不能为空'; return }
  try {
    await api.put(`/api/admin/user/${pwdTarget.value.id}/password`, { password: newPassword.value })
    showPwdForm.value = false
    alert('密码修改成功')
  } catch (e) {
    formError.value = e.response?.data?.message || '修改失败'
  }
}

async function deleteUser(user) {
  if (user.username === 'admin') return
  if (!confirm(`确定删除用户 "${user.username}" 吗？该用户的所有学习数据将被清除。`)) return
  try {
    await api.delete(`/api/admin/user/${user.id}`)
    loadUsers()
  } catch (e) {
    alert(e.response?.data?.message || '删除失败')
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
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.btn-add { padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; }
.user-list { background: white; border-radius: 12px; padding: 20px; overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid #f0f0f0; font-size: 14px; }
th { font-weight: 600; color: #666; background: #fafafa; }
.role-tag { padding: 2px 10px; border-radius: 12px; font-size: 12px; }
.role-tag.admin { background: #e8d5f5; color: #8e44ad; }
.role-tag.user { background: #d5f5e3; color: #27ae60; }
.btn-edit { padding: 4px 12px; border: 1px solid #667eea; color: #667eea; border-radius: 4px; background: white; cursor: pointer; margin-right: 8px; }
.btn-del { padding: 4px 12px; border: 1px solid #e74c3c; color: #e74c3c; border-radius: 4px; background: white; cursor: pointer; }
.btn-del:disabled { opacity: 0.3; cursor: not-allowed; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: white; border-radius: 12px; padding: 32px; width: 420px; }
.modal h3 { margin-bottom: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; margin-bottom: 4px; font-size: 13px; font-weight: 500; }
.form-group input, .form-group select { width: 100%; padding: 10px 12px; border: 1px solid #ddd; border-radius: 6px; box-sizing: border-box; font-size: 14px; }
.error-msg { color: #e74c3c; font-size: 13px; margin-bottom: 12px; }
.modal-actions { display: flex; gap: 12px; margin-top: 20px; }
.btn-save { padding: 10px 24px; background: #27ae60; color: white; border: none; border-radius: 6px; cursor: pointer; }
.btn-cancel { padding: 10px 24px; background: #95a5a6; color: white; border: none; border-radius: 6px; cursor: pointer; }
</style>
