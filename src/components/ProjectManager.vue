<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useProjectStore } from '@/stores/projectStore'

const router = useRouter()
const projectStore = useProjectStore()

const showCreate = ref(false)
const newProjectName = ref('')
const createError = ref('')

async function handleCreate() {
  createError.value = ''
  const name = newProjectName.value.trim()
  if (!name) { createError.value = '请输入项目名称'; return }
  const ok = await projectStore.createProject(name)
  if (ok) {
    router.push('/workspace')
  } else if (projectStore.error) {
    createError.value = projectStore.error
  }
  // 用户取消目录选择时不显示错误
}

async function handleOpen() {
  const ok = await projectStore.openProject()
  if (ok) {
    router.push('/workspace')
  } else if (projectStore.error) {
    createError.value = projectStore.error
  }
}
</script>

<template>
  <div class="pm-root">
    <div class="pm-card">
      <h1 class="pm-title">Draft GIT</h1>
      <p class="pm-sub">多文件文本集的版本控制编辑器</p>

      <div class="pm-actions">
        <button class="pm-btn primary" @click="handleOpen">
          <span class="pm-icon">📂</span> 打开已有项目
        </button>
        <button class="pm-btn" @click="showCreate = !showCreate">
          <span class="pm-icon">✨</span> 新建项目
        </button>
      </div>

      <div v-if="showCreate" class="pm-create">
        <label class="pm-label">项目名称</label>
        <div class="pm-row">
          <input v-model="newProjectName" class="pm-input" placeholder="如: myProject"
            @keyup.enter="handleCreate" />
          <button class="pm-btn primary sm" @click="handleCreate" :disabled="projectStore.isLoading">
            {{ projectStore.isLoading ? '创建中...' : '确认' }}
          </button>
        </div>
        <p v-if="createError" class="pm-err">{{ createError }}</p>
      </div>

      <p v-if="projectStore.error" class="pm-err">{{ projectStore.error }}</p>

      <div class="pm-footer">
        <router-link to="/test/tokenizer" class="pm-link">Tokenizer 测试工具</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pm-root {
  min-height: 100vh; display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
}
.pm-card {
  background: #fff; border-radius: 16px; padding: 48px 40px; width: 420px;
  box-shadow: 0 20px 60px rgba(0,0,0,.15); text-align: center;
}
.pm-title { font-size: 2rem; font-weight: 800; color: #1e293b; margin: 0 0 4px; }
.pm-sub { font-size: .85rem; color: #64748b; margin: 0 0 32px; }
.pm-actions { display: flex; flex-direction: column; gap: 12px; }
.pm-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 12px 24px; border: 2px solid #e2e8f0; border-radius: 10px;
  background: #fff; font-size: .95rem; font-weight: 600; color: #334155;
  cursor: pointer; transition: all .2s;
}
.pm-btn:hover { border-color: #6366f1; color: #6366f1; background: #f5f3ff; }
.pm-btn.primary { background: #6366f1; color: #fff; border-color: #6366f1; }
.pm-btn.primary:hover { background: #4f46e5; }
.pm-btn.sm { padding: 8px 16px; font-size: .85rem; }
.pm-icon { font-size: 1.2rem; }
.pm-create { margin-top: 20px; text-align: left; }
.pm-label { display: block; font-size: .8rem; font-weight: 600; color: #475569; margin-bottom: 6px; }
.pm-row { display: flex; gap: 8px; }
.pm-input {
  flex: 1; padding: 10px 14px; border: 2px solid #e2e8f0; border-radius: 8px;
  font-size: .9rem; outline: none; transition: border .2s;
}
.pm-input:focus { border-color: #6366f1; }
.pm-err { color: #dc2626; font-size: .8rem; margin: 8px 0 0; }
.pm-footer { margin-top: 24px; }
.pm-link { color: #6366f1; font-size: .8rem; text-decoration: none; }
.pm-link:hover { text-decoration: underline; }
</style>
